# AI Adventure project instructions

AI Adventure lets authors work with an AI assistant to create text adventures that players can explore in their own words. This repository contains two game engines. The key difference is who decides what happens when a player tries something.

- **Classic** runs adventures written as JSON rules. The AI Game Master interprets the player's request, calls engine tools and narrates the result. The engine enforces the rules and updates the world.
- **Thinking** runs adventures written in `module.md`. Start with [YAML front matter](authoring/thinking/README.md#write-for-the-game-master) containing only the public `id` and `title`. The private prose that follows may use headings. The GM opens the game from the prose, judges each move using the author's directions and keeps a private notebook of what changes. Authors can choose a **classic-style text adventure** with specific solutions or an **open-ended RPG** where the Game Master can improvise and accept unexpected solutions.

Each engine needs one story file for standalone play. Keep the ID that `ai-adventure create` derives from the folder name. Keep Classic’s `premise` in `adventure.json`. For either engine, [Take a Lantern submissions](authoring/PUBLISH.md#submit-to-take-a-lantern) require `listing.json` beside the story file with exactly `description`, `difficulty` and `duration`. The cover is optional.

When working on a classic-style adventure, check which engine it uses. The style alone doesn't tell you which file format or authoring guide applies.

## Find the right instructions

- To **use the npm package**, start with the [toolkit README](toolkit/README.md). For a new story, work in the author’s workspace and read the generated `AGENTS.md` after `ai-adventure create`. For an existing app, see [project instructions](toolkit/README.md#use-the-toolkit-in-an-existing-project).
- To **change this repository**, follow the development workflow below. The npm build ships a [separate guide for consumers](toolkit/PACKAGE-AGENTS.md) as the package’s `AGENTS.md`.

Before planning or building, read the [requirements](docs/requirements/README.md), [architecture](docs/architecture/README.md), relevant [decisions](docs/decisions/README.md) and [build plan](docs/build-plans/README.md). Stay within the requested step. A request for a plan stops at the plan.

## Changes and releases

- Treat branches, pull requests and pushes to main as development. Merge tested changes without bumping the npm version on each merge. Never publish from a push. Keep test adventures and walkthroughs in `examples/`. Public story changes go to the separate catalog. Site-only changes go to Take a Lantern.
- A request to release authorizes that release. Follow the [release checklist](docs/development.md#npm-releases) and handle tests, artifact review, direct npm publication, GitHub Release and verification. No separate owner review of the commit, checksum or npm staging page is needed.
- Pair each verified npm release with an immutable `vX.Y.Z` Git tag and a GitHub Release at that exact commit. Update and test the website's published npm pin and lockfile as part of the same release. Keep its catalog revision independent. Production deployment needs owner authorization.

## Non-negotiable boundaries

- All code must follow the [execution lifecycle](docs/architecture/execution-lifecycle.md). Read it before changing gameplay. Fix divergences in code and add regression coverage. **Only a person can approve changes to the spec**, including wording and examples. Show the proposed change and its effect on play separately and obtain explicit human approval before editing the spec or implementing different behavior.
- Keep the engine independent of stories, services and clients. Edit source files only. Keep secrets and hidden rules server-side. Never publish test games, auto-publish drafts or deploy without authorization.
- Keep raw transcripts private. Query only disposable copies of saves. Never connect a second client to the running preview database.

## Distribution

- Author from the installed toolkit with `ai-adventure create`. For local play use `ai-adventure play --assistant` with an active assistant following the generated AGENTS.md, or put the author’s own `OPENAI_API_KEY` in the draft’s private `.env` for `ai-adventure play --openai`. Never ask for a key in chat. Keep credential files out of submissions.
- An engine checkout and the installed toolkit each work independently. Keep test games in `examples/<engine>/`. For all regressions, use a sibling [ai-adventure-catalog](https://github.com/twiddlingbits/ai-adventure-catalog/) checkout and run `npm run test:all`. Propose changes to published games there. The separate website owns the release lock, guest storage, branding and deployment.
- Run `npm run toolkit:test` after distribution changes. It installs the packed artifact outside the checkout.

## Working on a task

Follow the [development workflow](docs/development.md). Use the relevant sections below.

- **Start or resume.** Read `board.md` under `ai-adventure/` in the Git common directory. Check ownership before editing. Follow [team coordination](docs/development.md#working-together) for parallel work and [model assignments and independent reviews](docs/development.md#models-and-reviews) before substantive integration.
- **Plan, resume a milestone, close out or release.** Follow [board and tzTrack triage](docs/development.md#board-or-tztrack). Track unresolved issues. Keep coordination files private.
- **When deferring an idea**, including “wait until a game needs it,” immediately file a tzTrack `idea` in AI Adventure or update its existing match. Include a concrete example and when to revisit it.
- **Build and verify.** Follow [architecture and history practices](docs/development.md#keep-the-architecture-and-history-intact). Run `npm run check` and `npm test` after source or build changes. Replay every built-in game after engine changes. Preserve plans and results in Git.
- **Adventure tests.** Keep synthetic moves, walkthroughs and expected results in the adventure’s own `tests/` folder, next to `adventure.json` or `module.md`, in both the engine examples and the separate catalog. Keep shared runners in `scripts/` and engine and integration checks in the repository’s `tests/`. Use the [authoring toolkit](authoring/README.md#test-your-adventure). Run `npm run test:adventure -- <classic-source-folder>` for Classic cases. For Thinking, check the files, then rehearse the opening and the scenarios separately. Keep test data out of builds and answer keys out of model requests.
- **Classic adventures.** Before designing or reviewing an adventure for the Classic engine, read the [Classic authoring guide](authoring/classic/README.md) and [authoring principles](authoring/classic/PRINCIPLES.md).
- **Thinking adventures.** Before designing or reviewing a Thinking adventure, read the [Thinking overview](authoring/thinking/README.md) and the guide for its style of play. Use [Design a puzzle with a set solution](authoring/thinking/CLASSIC.md) for puzzles with author-defined solutions or [Write an open-ended RPG](authoring/thinking/RPG.md) when the Game Master can judge new solutions. For art, read [Illustrate a Thinking adventure](authoring/thinking/ILLUSTRATIONS.md).
- **Thinking media.** Follow [Images, voices, narration and sound effects](authoring/thinking/README.md#images-voices-narration-and-sound-effects). Use the named arrays in `images/images.json`, `voices/voices.json`, `narration/narration.json` and `effects/effects.json`. When improving or testing a game, generate images, voices, narration and sound effects as useful, including during play. No separate spending confirmation is needed. Respect budget limits and confirm account changes separately. Keep selection descriptions private. Store public words once in `caption` for handouts, reverse views and recorded objects. Omit redundant captions elsewhere. Image recordings reference the image by filename. Music and ambient sound share one background loop. Repeat the filename across locations to keep playing. Use `file` and `kind` for images, narration and sound effects and `name` for reusable voices. Let the GM choose within the intent of the module. Keep essential clues in the text.
- **Thinking voices.** Read [Cast a Thinking adventure](authoring/thinking/VOICES.md). Cast from the module, offer auditions when helpful or follow the author’s choices. Keep a consistent narrator and separate character voices. Make interesting use of acting directions. Distinguish pre-recorded narration supplied with the game from live narration made during play. Keep keys, bindings and auditions private. Follow [Mix recorded and live narration](authoring/thinking/NARRATION.md) for exact recorded passages by filename. Review `voices` and `narration` alongside `images` in private playtest reports.
- **Thinking sound effects.** Follow [Sound effects in Thinking](authoring/thinking/EFFECTS.md). Preview the request before spending. Use one private ElevenLabs key per environment. The GM may select approved clips during play. Keep clues in the text and review `effects` in the same private history.
- **At adventure closeout.** Update the relevant authoring guides with tested lessons.
- **Illustrated adventures.** After story or art changes, [check the story against each view](authoring/thinking/ILLUSTRATIONS.md#check-the-story-against-each-view). Give a fresh independent reviewer all anonymous images, including unchanged scenes. Separately check expected and absent details in the location art itself across affected states. Verify icons and clickable areas independently. Report omissions and unchecked views.
- **After every playtest.** Follow the [reporting guide](authoring/PLAYTEST.md#report-back-after-every-playtest). Always include GM feedback on issues, entertainment and optional challenges separately from observed results. Say when feedback was off, missing or empty. Keep `.ai-adventure/playtests/` private.
- **Illustration history.** Follow [the prompt history and blind review workflow](authoring/thinking/ILLUSTRATIONS.md#keep-a-prompt-history). Append each generated image or edit to the adventure’s `ART-PROMPTS.md`. For finished Thinking art, give only the `review` output of `describe-images` to a fresh vision agent without inherited context. Compare its observations with the module afterward. Correct and report clear prompt errors. Refer creative choices to the author.
- **Use Turn Zero.** Record meaningful use in the private `turnzero-<role>.md` logs. Follow the [feedback procedure](docs/development.md#turn-zero-usage-and-feedback) to submit new sanitized findings and maintain `feedback.md`. Never include private or identifying material.
