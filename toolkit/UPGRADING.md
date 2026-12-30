# Upgrade AI Adventure

The examples use a global install. For a project dependency, use `npm exec --offline -- ai-adventure` in place of `ai-adventure`.

Back up your source folder and try the upgrade on a copy. Follow the sections that apply to your project. Check the [release notes](https://github.com/twiddlingbits/ai-adventure/releases) before replacing a deployed game.

## Check compatibility first

This release runs Thinking adventures written in `module.md`. If your app uses a different story format, keep it on its compatible toolkit version while you plan the move. There is no automatic conversion of stories or saves. For a site with several games, verify every game, link and saved journey on a private copy before changing the production dependency.

## Moving from the scoped package

If you installed the previous CLI globally, uninstall it with `npm uninstall --global @twiddlingbits/ai-adventure` before installing `ai-adventure`. Both use the same command. In apps, replace the old dependency and import prefix with `ai-adventure`, check each subpath against the [current exports](APPS.md) and regenerate the lockfile.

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

1. Move the existing `id` and `title` from `listing.json` into the header. Keep a [complete three-field listing](../authoring/PUBLISH.md#write-a-catalog-listing) if you want menu details. Otherwise move the old listing outside the adventure folder.
2. Preserve the existing prose. If you still have a JSON scene block, replace it with prose. Explain where the player starts, what they carry, the known exits, their goal and which clues they can see. Only the body counts toward the 12,000-character limit. Headings are optional. The Game Master uses the prose to write the introduction and fill in the panel.
3. For illustrated play, remove `opening` from `images/images.json`. Keep `theme` and `images`. Describe when to show each picture. Rename `alt` to `caption`. Keep captions for handouts, reverse views and recorded objects. Omit them for other pictures if redundant. On object and handout recordings use `image` and remove `text` and `description`. Check the MP3 against the caption. Reply recordings still require both fields.
4. Move your cast to `voices/voices.json` and provide the `voices` array. Give effects a top-level `effects` array with a full MP3 `file`, `kind` (`event` or `ambience`) and `description` for each entry. Replace a video’s old `loop` flag with `"loopStart": 0` for a full loop or omit it for one play. Use a new save for revised media.
5. Run `ai-adventure check` and `ai-adventure test`. Build into a fresh folder with `ai-adventure build --out ../new-build`. Start a new game and check the introduction, panel and pictures for missing clues or spoilers.

## Update an app

Version 0.4 replaces `startPreview` with `startPreviewServer`. Use the public exports in the [app integration guide](APPS.md) in place of raw source paths.

If you use `ai-adventure/thinking` directly, replace `fresh(scene, images)` with `await start(respond, images)`. Your `respond` function now handles both `start` and `move`. Return the accepted notebook as `memory` (a string, or `null` for no change). The server adapter translates the GM’s `edits` into this value. An illustrated start also requires `handout: null` and `newlySolved: []`. The game server handles this for you when you use its request handlers.
