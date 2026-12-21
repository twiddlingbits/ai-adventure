# AI Adventure project instructions

Before planning or building, read the [requirements](docs/requirements/README.md), [architecture](docs/architecture/README.md), relevant [decisions](docs/decisions/README.md) and [build plan](docs/build-plans/README.md). Stay within the requested step. A request for a plan stops at the plan.

## Non-negotiable boundaries

- All code must follow the [execution lifecycle](docs/architecture/execution-lifecycle.md). Read it before changing gameplay. Fix divergences in code and add regression coverage. **Only a person can approve changes to the spec**, including wording and examples. Show the proposed change and its effect on play separately and obtain explicit human approval before editing the spec or implementing different behavior.
- Keep the engine independent of stories, services and clients. Edit source files only. Keep secrets and hidden rules server-side. Never publish test games, auto-publish drafts or deploy without authorization.
- Keep raw transcripts private. Query only disposable copies of saves. Never connect a second client to the running preview database.

## Working on a task

Follow the [development workflow](docs/development.md). Use the relevant sections below.

- **Start or resume.** Read `board.md` under `ai-adventure/` in the Git common directory. Check ownership before editing. Follow [team coordination](docs/development.md#working-together) for parallel work and [model assignments and independent reviews](docs/development.md#models-and-reviews) before substantive integration.
- **Plan, resume a milestone, close out or release.** Follow [board and tzTrack triage](docs/development.md#board-or-tztrack). Track unresolved issues. Keep coordination files private.
- **When deferring an idea**, including “wait until a game needs it,” immediately file a tzTrack `idea` in AI Adventure or update its existing match. Include a concrete example and when to revisit it.
- **Build and verify.** Follow [architecture and history practices](docs/development.md#keep-the-architecture-and-history-intact). Run `npm run check` and `npm test` after source or build changes. Replay every built-in game after engine changes. Preserve plans and results in Git.
- **Design or review adventures.** Read and update the relevant [Classic principles](authoring/classic/PRINCIPLES.md) or [Thinking guide](authoring/thinking/README.md) with tested lessons at closeout.
- **Use Turn Zero.** Record meaningful use in the private `turnzero-<role>.md` logs. Follow the [feedback procedure](docs/development.md#turn-zero-usage-and-feedback) to submit new sanitized findings and maintain `feedback.md`. Never include private or identifying material.
