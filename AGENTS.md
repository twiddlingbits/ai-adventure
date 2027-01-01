# AI Adventure Kit project instructions

**Shared information across repositories.** Keep one authoritative source in the repository that owns the subject. Link to it, derive content from it or copy it at build time. When it changes, check dependent documentation and generated files, then coordinate any required releases. Maintainers can find the full rule under “Shared information across repositories” in Take a Lantern’s coordination guide (`docs/repositories.md`).

**Writing about AI Adventure Kit**

Read and use [Describing AI Adventure Kit](docs/project-description.md) when writing or revising READMEs, GitHub repository descriptions, npm listings, Reddit posts, articles, announcements and other public copy. Choose the description that fits the space and adapt it to the audience. Verify feature and availability claims against the release you’re describing. Distinguish optional AI help during authoring from the AI Game Master’s role during play.

AI Adventure Kit lets authors work with an AI assistant to create text adventures that players can explore in their own words.

**Thinking** runs adventures written in `module.aak.md`. Start with [YAML front matter](authoring/MODULE.md#write-for-the-game-master) containing only the public `id` and `title`. The private prose that follows may use headings. The GM opens the game from the prose, judges each move using the author's directions and keeps a private notebook of what changes. Give the Game Master facts, character motives and consequences to judge the player’s ideas.

Standalone play needs only `module.aak.md`. Keep the ID that `aak create` derives from the folder name. For [Take a Lantern submissions](authoring/PUBLISH.md#write-a-catalog-listing), put `listing.json` and `cover.webp` beside the module. Match its ID and title and identify the Thinking edition and engine. Follow the example in the publishing guide. Set `updated` to the latest change to the story, rules or in-game media.

## Find the right instructions

- To **use the npm package**, start with the [toolkit README](README.md). For a new story, work in the author’s workspace and read the generated `AGENTS.md` after `aak create`. For an existing app, see [project instructions](README.md#use-the-toolkit-in-an-existing-project) and [app integration](package/APPS.md).
- To **change this repository**, follow the development workflow below. The npm build ships a [separate guide for consumers](package/PACKAGE-AGENTS.md) as the package’s `AGENTS.md`.

Before planning or building, read the [requirements](docs/requirements/README.md), [architecture](docs/architecture/README.md), relevant [decisions](docs/decisions/README.md) and [build plan](docs/build-plans/README.md). Stay within the requested step. A request for a plan stops at the plan.

## Changes and releases

- Follow [development and push rules](docs/development.md#local-development-and-pushes) and the [package boundary](docs/architecture/README.md#where-code-belongs). This repository owns the Thinking engine, game server, the complete player UI, toolkit, author guides and test adventures.
- Publish npm only when the owner requests a release. Follow the [release checklist](docs/development.md#npm-releases) through verification and the matching GitHub Release. No separate owner review of the commit, digest or staging page is needed.

## Non-negotiable boundaries

- Read the [Thinking game flow](docs/architecture/thinking.md) before changing gameplay. Preserve the approved gameplay requirements. Fix divergences in code and add regression coverage. **Only a person can approve changes to the spec**, including wording and examples. Show the proposed change and its effect on play separately and obtain explicit human approval before editing the spec or implementing different behavior.
- Keep the engine independent of stories, services and clients. Edit source files only. Keep secrets and hidden rules server-side. Never publish test games, auto-publish drafts or deploy without authorization.
- Keep raw transcripts private. Query only disposable copies of saves. Never connect a second client to the running preview database.

## Distribution

- Follow [one teaching adventure](docs/development.md#one-teaching-adventure) when changing the npm package, starter, README or author guides. Check the installed example and the printed module together.
- Create an adventure with `npx -y ai-adventure-kit create <folder>`. Run `npx aak` commands inside the new project. Use `npx aak play` for a terminal or `npx aak serve` for a browser. Both default to an active assistant following the generated AGENTS.md. For paid play, put the author’s own `OPENAI_API_KEY` in the draft’s private `.env` and add `--openai`. Never ask for a key in chat. Keep credential files out of submissions.
- An engine checkout and the installed toolkit each work independently. Keep test games in `examples/`. For all regressions, use the [lantern-games publisher source](docs/local-development.md#test-with-the-published-games) and run `npm run test:all`. The [UAI Adventure Catalog](https://github.com/twiddlingbits/universal-adventure-catalog/) provides discovery and submission guidance.
- Run `npm run toolkit:test` after distribution changes. It installs the packed artifact outside the checkout.

## Working on a task

Follow the [development workflow](docs/development.md). Use the relevant sections below.

- **Start or resume.** Find `board.md` using [the coordination instructions](docs/development.md#working-together) and read it. Check ownership before editing. Follow [team coordination](docs/development.md#working-together) for parallel work and [model assignments and independent reviews](docs/development.md#models-and-reviews) before substantive integration.
- **Plan, resume a milestone, close out or release.** Follow [board and tzTrack triage](docs/development.md#board-or-tztrack). Track unresolved issues. Keep coordination files private.
- **When deferring an idea**, including “wait until a game needs it,” immediately file a tzTrack `idea` in AI Adventure Kit or update its existing match. Include a concrete example and when to revisit it.
- **Build and verify.** Follow [architecture and history practices](docs/development.md#keep-the-architecture-and-history-intact). Run `npm run check` and `npm test` after source or build changes. Replay every built-in game after engine changes. Preserve plans and results in Git.
- **Adventure tests.** Keep synthetic moves, walkthroughs and expected results in the adventure’s own `tests/` folder, next to `module.aak.md`, in both the engine examples and the publisher source. Keep shared runners in `scripts/` and engine and integration checks in the repository’s `tests/`. Use the [authoring toolkit](authoring/README.md#test-your-adventure). Check the files, then rehearse the opening and the scenarios separately. Keep test data out of builds and answer keys out of model requests.
- **Thinking adventures.** Before designing or reviewing a Thinking adventure, read the [Thinking overview](authoring/FIRST-GAME.md), [module reference](authoring/MODULE.md) and [Write an RPG with an AI Game Master](authoring/RPG.md). Use [Design a puzzle for an AI Game Master](authoring/PUZZLES.md) for clues, consequences and unexpected approaches. For art, read [Illustrate a Thinking adventure](authoring/ILLUSTRATIONS.md).
- **Thinking media.** Follow [Images, voices, narration and sound effects](authoring/MODULE.md#images-voices-narration-and-sound-effects). Use the named arrays in `images/images.json`, `voices/voices.json`, `narration/narration.json` and `effects/effects.json`. When improving or testing a game, generate images, voices, narration and sound effects as useful, including during play. No separate spending confirmation is needed. Respect budget limits and confirm account changes separately. Keep selection descriptions private. Store public words once in `caption` for handouts, reverse views and recorded objects. Omit redundant captions elsewhere. Image recordings reference the image by filename. Music and ambient sound share one background loop. Repeat the filename across locations to keep playing. Use `file` and `kind` for images, narration and sound effects and `name` for reusable voices. Let the GM choose within the intent of the module. Keep essential clues in the text.
- **Video illustrations.** For Thinking examples and the local publisher checkout, follow the [video prerequisites](authoring/ILLUSTRATIONS.md#prerequisites) and use `node cli/main.mjs video --help` here. Accept downloaded clips or generate with Veo. Edit with FFmpeg directly or an editor. Use `video prepare` for game exports and verify the installed command. Keep credentials, masters and job records private. Test the video and any sound in play.
- **Thinking voices.** Read [Cast a Thinking adventure](authoring/VOICES.md). Cast from the module, offer auditions when helpful or follow the author’s choices. Keep a consistent narrator and separate character voices. Make interesting use of acting directions. Distinguish pre-recorded narration supplied with the game from live narration made during play. Keep keys, bindings and auditions private. Follow [Mix recorded and live narration](authoring/NARRATION.md) for exact recorded passages by filename. Review `voices` and `narration` alongside `images` in private playtest reports.
- **Thinking sound effects.** Follow [Sound effects in Thinking](authoring/EFFECTS.md). Preview the request before spending. Use one private ElevenLabs key per environment. The GM may select approved clips during play. Keep clues in the text and review `effects` in the same private history.
- **At adventure closeout.** Update the relevant authoring guides with tested lessons.
- **Illustrated adventures.** Give each illustration one WebP or one silent VP9 WebM. For video, check the full motion, apparent state changes and target placement. Check the held final pose of a single pass or the keyframe and join at `loopStart` on desktop and phone. Mark unsampled intervals unchecked. After story or art changes, [check the story against each view](authoring/ILLUSTRATIONS.md#check-the-story-against-each-view). Give a fresh independent reviewer all anonymous images, including unchanged scenes. Separately check expected and absent details in the location art itself across affected states. Verify icons and clickable areas independently. Report omissions and unchecked views.
- **After every playtest.** Follow the [reporting guide](authoring/PLAYTEST.md#report-back-after-every-playtest). Always include GM feedback on issues, entertainment and optional challenges separately from observed results. Say when feedback was off, missing or empty. Keep `.ai-adventure/playtests/` private.
- **Illustration history.** Follow [the prompt history and blind review workflow](authoring/ILLUSTRATIONS.md#keep-a-prompt-history). Append each generated image or edit to the adventure’s `ART-PROMPTS.md`. For finished Thinking art, give only the `review` output of `describe-images` to a fresh vision agent without inherited context. Compare its observations with the module afterward. Correct and report clear prompt errors. Refer creative choices to the author.
- **Use Turn Zero.** Record meaningful use in the private `turnzero-<role>.md` logs. Follow the [feedback procedure](docs/development.md#turn-zero-usage-and-feedback) to submit new sanitized findings and maintain `feedback.md`. Never include private or identifying material.
