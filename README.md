# AI Adventure

Play a text adventure in your own words. In **Classic**, an engine checks the rules and the Game Master narrates the result. In **Thinking**, the Game Master judges the move from the author's prose and keeps a private notebook alongside a public view of the current scene. Start with the [Thinking module guide](authoring/thinking/README.md) to choose a classic text adventure or a natural RPG simulation. Both modes run locally. Public release and human Classic acceptance are still pending.

## Run locally

Use Node.js 24. Run `npm ci` in the repository root, then choose a command.

| Command | What opens | Model use |
| --- | --- | --- |
| `npm run dev:classic` or `npm run dev` | [Classic rehearsal](http://127.0.0.1:5173/), a recorded Tram route | Offline |
| `npm run dev:live` | [Classic](http://127.0.0.1:5176/), free-form play | Paid, Terra by default |
| `npm run dev:adventures` | [All local adventures](http://127.0.0.1:5203/), with separate Thinking and Classic sections | Paid, each engine keeps its own settings |
| `npm run dev:thinking` | [Thinking](http://127.0.0.1:5188/), Dragon, Bees and the cave | Paid, choose Astra (default), Terra High or Terra Low |

Live play requires `OPENAI_API_KEY` in the ignored `backend/.env`. Use fictional player details. Keep private saves, notebooks and transcripts under `.local-saves/` out of Git. See [Classic setup and limits](scripts/classic/README.md) or [Thinking setup, terminal play and limits](scripts/thinking/README.md) before making paid requests.

Each story has [one editable source folder](adventures/README.md). The combined preview builds and opens the selected stories under `dist/adventures/`. Run `npm run build:adventure` to check and build those folders without starting a server. The hosted Classic build has its own selection.

## Find the right file

Pick the area, then the mode. A `shared/` directory contains work used by both modes. A missing directory means that area has no separate implementation for that mode.

| Area | Classic | Thinking |
| --- | --- | --- |
| Author guides | [Create JSON rules](authoring/classic/README.md) | [Write a prose module](authoring/thinking/README.md) |
| Adventures | [Test games](adventures/classic/test/) and [catalog](adventures/classic/catalog/) | [Test games](adventures/thinking/test/) and [catalog](adventures/thinking/catalog/) |
| Engine | [Rules, actions and state](engine/classic/) | [Session and notebook edits](engine/thinking/) |
| Backend | [Game API and tools](backend/classic/) | [Local service](backend/thinking/) and [system prompt](backend/thinking/game-master.md) |
| Browser | [Classic](web/classic/) | [Thinking](web/thinking/) |
| Commands | [Classic](scripts/classic/) | [Thinking](scripts/thinking/) |
| Tests | [Classic](tests/classic/) | [Thinking](tests/thinking/) |
| Requirements | [Classic](docs/requirements/classic.md) | [Thinking](docs/requirements/thinking.md) |
| Architecture | [Classic](docs/architecture/classic.md) | [Thinking](docs/architecture/thinking.md) |

Start with [shared requirements](docs/requirements/), the [architecture guide](docs/architecture/) and [execution lifecycle](docs/architecture/execution-lifecycle.md). [Decisions](docs/decisions/) and [build plans and results](docs/build-plans/) follow project history. [Development](docs/development.md) covers working agreements. Only the server selects stories. See [adventure organization](adventures/) for the test and catalog boundary.

## Check the project

- `npm run check` checks TypeScript. `npm test` builds the Classic package and runs all offline suites. Use `npm run test:classic`, `npm run test:thinking` or `npm run test:shared` to focus on one set.
- `npm run docs:build` checks and renders the [author guides](authoring/) and AI text exports. Run `npm run docs:preview` for [the local documentation](http://127.0.0.1:5192/).
- [Matched evaluations](scripts/shared/compare-modes.mjs) use the same commands on both modes and incur model charges. See [how to run them](scripts/thinking/README.md#reproduce-the-tests) and the [first comparison](docs/build-plans/04c-thinking-web/RESULTS.md).

## Hosting and deployment

`npm ci` also installs the [Turn Zero CLI](https://turnzero.ai/cloud/concepts/turnzero-command/) at the project's pinned version. After a build, use `npm exec -- turnzero hash --path deploy` to inspect the local package without uploading it. No global installation is needed. Review CLI updates alongside the lockfile.

Turn Zero Cloud hosts the [live site](https://ai-adventure-t9qt7u.ai.host/) and its backend. The [health endpoint](https://ai-adventure-t9qt7u.ai.host/api/health) returns JSON from the [TypeScript handler](backend/functions/api/health.ts).

The [release catalog](adventures/catalog.json) supplies the public cards. The [local menu](adventures/local-menu.json) adds private games in the preview. **Test + catalog** is the default local view. Switch to **Catalog** to review the public selection.

The tracked manifest describes the public starter. The game route stays disabled outside a configured development environment. Before [hosting](https://turnzero.ai/cloud/getting-started/deploy-an-application/), follow the [private test plan](docs/build-plans/01-the-last-tram/PLAN.md#5-hosted-testing-and-timeout-protection). A separate development setup needs PostgreSQL, the numbered [migrations](backend/classic/migrations/) in order, a secret `TRAM_INVITE` of at least 24 random characters and a positive `TRAM_CALL_LIMIT` of at most 120. The database counter persists across runs. The handler also requires `TRAM_CALLABLE_ENABLED=true`. Leave it disabled until storage, access checks and gateway support for custom functions are verified. Never publish credentials or local settings.

The hosted development handler defaults to OpenAI Terra. Select `GAME_MASTER_PROVIDER=turnzero` to use the Turn Zero Gemini gateway instead. For OpenAI provide the same backend-only `OPENAI_API_KEY` through the hosting secret store. Reuse this single credential when production is authorized. No environment-specific key names, client keys or automatic provider switching. The current build keeps production play disabled. Confirm provider egress and billing before enabling hosted play.

## Optional Codex integration

If you use Codex, [`.codex/config.toml`](.codex/config.toml) tells it where to find the [Turn Zero MCP server](https://turnzero.ai/cloud/getting-started/connect-your-tool/). To connect, run `codex mcp login turnzero` from the repository root, sign in through your browser, and start a new Codex session.

## License

[MIT](LICENSE)
