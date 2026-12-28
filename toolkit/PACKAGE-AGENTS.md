# Using the installed AI Adventure toolkit

Before writing a public description, README introduction, listing, article or announcement, read [Describing AI Adventure](../docs/project-description.md). Adapt the examples to the audience and distinguish creative help during authoring from the AI’s role during play.

Resolve the file paths in this guide from the installed package root. Run commands in the caller’s project. Keep changes in that project and follow its instructions. Files in this directory belong to the installed version and can be replaced on upgrade.

## Choose the task

- **Thinking media.** Read “Images, voices, narration and sound effects” in `authoring/thinking/MODULE.md`. Each file contains the matching list in `images/images.json`, `voices/voices.json`, `narration/narration.json` or `effects/effects.json`. Follow the author’s instructions and budget for paid media. Standing permission can cover images, voices, narration and sound effects for improvement or testing, including during play, without asking again for each batch. Confirm account changes separately. Use a private `description` for each GM choice. Give handouts, reverse views and recorded objects a public `caption`. Omit other captions if they add nothing. Use `image` alone for the recording’s script. Music and environmental sounds share one loop. Repeat the filename across locations to keep playing. Refer to images, recordings and effects by `file` and voices by `name`. Review `images`, `voices`, `narration` and `effects` together in the private playtest history.
- **Cast a Thinking adventure.** Follow `authoring/thinking/VOICES.md` and `authoring/thinking/NARRATION.md`. Select recorded passages by `file` in `performance.reply` alongside live directions. Cast from the module, offer auditions when helpful or follow the author’s direction. Keep the narrator distinct from characters and use expressive acting directions. Pre-recorded narration ships with the game. Live narration is made during play. Keep keys, private voice choices and playtest records out of the build.
- **Prepare sound effects.** Follow `authoring/thinking/EFFECTS.md`. Preview each request and respect the author’s budget. Use one private ElevenLabs key per environment. Approve clips before building. Let the GM choose from them while keeping clues in the text.

- **Try the sample.** Follow “Setup instructions for the desktop AI assistant” in the package README (`README.md`). If this package is already installed locally, use the local CLI described below and skip the global install.
- **Start a story.** Read `authoring/README.md` to compare the engines. Create a new folder with `ai-adventure create <folder> --classic` for JSON rules or `ai-adventure create <folder> --thinking` for a plain-English adventure module. Change into the folder and read its generated `AGENTS.md` before continuing.
- **Edit a story.** Use its own `AGENTS.md` if present. For `adventure.json`, start with the Classic guide (`authoring/classic/README.md`) and principles (`authoring/classic/PRINCIPLES.md`). For `module.md`, start with Thinking (`authoring/thinking/README.md`) and consult `authoring/thinking/MODULE.md` for the file format and timing. Choose authored puzzles (`authoring/thinking/CLASSIC.md`) or open-ended role-play (`authoring/thinking/RPG.md`). For the exact Classic hook order, read `authoring/classic/LIFECYCLE.md`. For artwork and turning around, use `authoring/thinking/ILLUSTRATIONS.md`. See `authoring/PLAY.md` for testing and `authoring/PUBLISH.md` for local, catalog, hosted and app distribution.
- **Play or test.** Follow the adventure’s `AGENTS.md`. If absent or from an older release, read the draft instructions (`toolkit/AUTHOR.md`) too. Keep expected answers out of the Game Master’s context. Use assistant mode unless the user chooses paid API calls. Start the assistant loop before a new Thinking game so it can answer the opening request.
- **Build an app.** Read `toolkit/APPS.md`. For an upgrade, see `toolkit/UPGRADING.md`. Check the public exports in `package.json` before importing. Keep private story data and provider keys on the server.

Standalone games need only their story file. Keep the ID that the CLI sets from the lowercase folder name. Classic keeps `id`, `title` and `premise` in `adventure.json`. Thinking starts `module.md` with a YAML header containing only `id` and `title`. Give the GM private prose below it. For older drafts, follow “Update a Thinking adventure” or “Update a Classic adventure” in `toolkit/UPGRADING.md`.

For either engine, Take a Lantern submissions require `listing.json` beside the story file with exactly `description`, `difficulty` and `duration`. Keep `id` and `title` in the story file. The cover is optional.

For playtest scenarios and private Thinking feedback, see `authoring/PLAYTEST.md`. It includes separate briefs for a fresh module reader, a blind player and an independent reviewer after play. Give the player only the preview link and the spoiler-free brief. Inspect the actual art at the opening and every turn. Flag unchecked views. Record observations by turn and compare them with the module before reading the GM’s critique.

After a story or art change, follow “Check the story against each view” in `authoring/thinking/ILLUSTRATIONS.md`. Include unchanged backgrounds in blind review. Separately compare the expected details with the actual location art for each relevant state. An icon alone cannot pass this check. Report missing, unexpected and unchecked details.

Always report GM feedback after playtesting. Compare matching runs in `.ai-adventure/playtests/` by story hash, revision and model. Summarize issues, entertainment and optional challenges separately from observed results. Say when feedback was off, missing or empty. Never send private history to the GM or blind testers.

For Thinking video, check “Prerequisites” in `authoring/thinking/ILLUSTRATIONS.md`. Use the author’s clip or preview a Veo job within their budget. Use FFmpeg directly or an editor for frame extraction and cuts. Run `ai-adventure video prepare` for the silent WebM and optional event MP3. Review both in play.

For generated art, follow “Keep a prompt history” in `authoring/thinking/ILLUSTRATIONS.md`. Append each prompt and revision to the adventure’s `ART-PROMPTS.md`. After export, give only the `review` object from `ai-adventure describe-images` to an independent visual reviewer without inherited context. Follow the guide for comparison and corrections.

## Run the installed CLI

With a local npm dependency, run `npm exec --offline -- ai-adventure --version` from the consuming project. Use the same prefix for commands such as `npm exec --offline -- ai-adventure guide --thinking`. With a global install, use `ai-adventure` directly. Run story commands in the adventure folder. Use the guides shipped here for this version.
