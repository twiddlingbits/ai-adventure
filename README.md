# AI Adventure

AI Adventure reimagines classic text adventures and tabletop role-playing for the AI era. Players describe what they want to do in their own words. A Game Master interprets and narrates, while the engine keeps the facts straight.

**Current status** · [Step 2A.1](docs/build-plans/02a1-game-master/PLAN.md) gives *The Last Tram* a Game Master who writes complete replies from checked outcomes. Start a fresh game for the new adventure format. It is a [test game](adventures/test/the-last-tram/adventure.json) for local play and private development. The [website catalog](adventures/catalog/) has no released games yet.

## Find your way around

- [Game requirements](GAME_REQUIREMENTS.md) describe the experience, game rules and playable steps. The requirements and plans contain puzzle spoilers.
- [Build plans](docs/build-plans/) preserve each milestone's plan and eventual results.
- [Architecture](docs/architecture/) describes the boundaries between components. [Decision records](docs/decisions/) explain why we chose them.

| Directory | Purpose |
| --- | --- |
| [engine](engine/) | Reusable game rules and Game Master logic, independent of hosting |
| [adventures](adventures/) | Private test games and website catalog stories |
| [authoring](authoring/) | Guides, templates and tools for adventure creators |
| [web](web/) | Browser application |
| [backend](backend/) | HTTP handlers and hosted integrations |
| [contracts](contracts/) | Player-facing request and response types for the web and future clients |
| [scripts](scripts/) | Local play, opt-in Gemini evaluations and packaging |
| [tests](tests/) | Checks that span components and the deployment package |
| [deploy](deploy/) | Turn Zero manifest and locally generated release files |

## Local development

You only need Node.js 24 and npm to run and build AI Adventure locally.

```sh
npm ci
npm run dev
```

Open [the local game](http://127.0.0.1:5173/) on the same machine. Try `look` or `examine the notice`. The offline Game Master recognizes a limited set of phrases. Use `help`, `inventory` and `restart` for controls. Both local modes apply the SQL migrations to a temporary PGlite database and use the same PostgreSQL adapter as the hosted handler. Each process has its own database. Restarting the server after backend or adventure changes clears its games.

Run commands from the repository root. Use `npm run check` for type checks and `npm test` for a build and offline tests of the engine, API, storage and package. Neither command calls an AI service. The SQL tests exercise the migration, pool and transaction logic. In-memory doubles simulate lost replies and expired sessions. `npm run preview` serves static files only.

### Optional live Gemini testing

With [local Turn Zero credentials](https://turnzero.ai/cloud/guides/run-your-application-on-your-machine/) provisioned in the ignored `deploy/.env`, run `npm run dev:live`. Open [the local Gemini game](http://127.0.0.1:5174/) on this machine. Anyone with access to this computer can play while it runs. Keep the server on loopback and avoid port forwarding. This mode sends player input, relevant scene facts and recent dialogue through Turn Zero to Gemini and spends account allowance. Its 80-call limit resets when the process restarts.

For a metered, synthetic playtest, run `node --env-file=deploy/.env scripts/playtest.mjs direct`. Other scenarios are `detour`, `nine`, `clue`, `continuity`, `agency`, `blocked`, `talk` and `variety`. In `variety`, review four unsuccessful moves together for specificity and repetition, then check whether the traveler leaps aboard. Its repeated-opening check is an evaluation aid only. The [command fixtures](adventures/test/the-last-tram/commands.json) keep the nine-turn route consistent across engine, retry and live checks. A final argument selects `world` (default, whole replies in the adventure's voice), `guided` (also include local notes), `baseline` (factual reply with optional reaction), `hybrid` or `selective`.

Use `node --env-file=deploy/.env scripts/compare-narrators.mjs intent` for ten interpretation checks. Replace `intent` with `writing world 1` for twenty replies from fixed rulings. Repeat with `baseline` and `guided` and trial `2` for the [blind comparison](docs/build-plans/02a1-game-master/PLAN.md#compare-writing-before-changing-defaults). An optional final model ID overrides narration only. Check pricing and available allowance first. Each run has a separate call limit. The playtest script permits one retry after an interpretation timeout. The browser waits for the player to retry. These are comparisons of model behavior and speed, with no guarantee of identical wording. Review the results for fairness, clues and repetition before drawing conclusions.

`npm ci` also installs the [Turn Zero CLI](https://turnzero.ai/cloud/concepts/turnzero-command/) at the project's pinned version. After a build, use `npm exec -- turnzero hash --path deploy` to inspect the local package without uploading it. No global installation is needed. Review CLI updates alongside the lockfile.

## Hosting and deployment

Turn Zero Cloud hosts the [live site](https://ai-adventure-t9qt7u.ai.host/) and its backend. The [health endpoint](https://ai-adventure-t9qt7u.ai.host/api/health) returns JSON from the [TypeScript handler](backend/functions/api/health.ts).

The tracked manifest still describes the public starter. The game route stays disabled outside a configured development environment. Before [hosting](https://turnzero.ai/cloud/getting-started/deploy-an-application/), follow the [private test plan](docs/build-plans/01-the-last-tram/PLAN.md#5-hosted-testing-and-timeout-protection). A separate development setup needs PostgreSQL, the migration, a secret `TRAM_INVITE` of at least 24 random characters and a positive `TRAM_CALL_LIMIT` of at most 120. The database counter persists across runs. Leave live calls disabled until access checks and storage are verified. Never publish credentials or local settings.

## Optional Codex integration

If you use Codex, [`.codex/config.toml`](.codex/config.toml) tells it where to find the [Turn Zero MCP server](https://turnzero.ai/cloud/getting-started/connect-your-tool/). To connect, run `codex mcp login turnzero` from the repository root, sign in through your browser, and start a new Codex session.
