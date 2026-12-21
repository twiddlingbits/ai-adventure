# AI Adventure

AI Adventure reimagines classic text adventures and tabletop role-playing for the AI era. Players describe what they want to do in their own words. A Game Master interprets and narrates, while the engine keeps the facts straight.

**Current status** · [Classic](docs/build-plans/03e22-classic-acceptance/RESULTS.md) is playable locally with format 26, callable tools and Terra. Human acceptance remains open. [Thinking](experiments/thinking/) runs the cave and Bees in a separate local browser rehearsal. The same Game Master can run two more adventures in a terminal. Nothing has been publicly released.

The offline preview rehearses a recorded Tram case. The local live picker also includes [Telling the Bees](adventures/test/telling-the-bees/) and [A Whale in Blue](adventures/test/last-proof/). Both stay out of the hosted selection. Use [the starter cases](authoring/templates/) or the recorded solutions in each of those games to check the rules without a provider.

## Find your way around

- [Game requirements](GAME_REQUIREMENTS.md) describe the experience, game rules and playable steps. The requirements and plans contain puzzle spoilers.
- [Build plans](docs/build-plans/) preserve each milestone's plan and eventual results.
- [Architecture](docs/architecture/) describes the boundaries between components. [Decision records](docs/decisions/) explain why we chose them.

| Directory | Purpose |
| --- | --- |
| [engine](engine/) | Reusable game rules and Game Master logic, independent of hosting |
| [adventures](adventures/) | Private test games and website catalog stories |
| [authoring](authoring/) | [Write with AI](authoring/README.md), [design and playtesting](authoring/PRINCIPLES.md), [live walkthrough](authoring/TRAM.md), [engine diagrams](authoring/ENGINE.md) and [format reference](authoring/FORMAT.md) |
| [web](web/) | Classic browser application |
| [experiments/thinking](experiments/thinking/) | Thinking Game Master, notebook, local browser and terminal |
| [backend](backend/) | HTTP handlers and hosted integrations |
| [contracts](contracts/) | Player-facing request and response types for the web and future clients |
| [scripts](scripts/) | Local play, opt-in Game Master evaluations and packaging |
| [tests](tests/) | Checks that span components and the deployment package |
| [deploy](deploy/) | Turn Zero manifest and locally generated release files |

## Thinking playtests

Run `npm run dev:thinking` and open [Thinking mode](http://127.0.0.1:5188/). Paid OpenAI requests and local private transcript recording are enabled. See [setup, play and limits](experiments/thinking/) and the [Game Master prompt](experiments/thinking/game-master.md).

## Classic local development

You only need Node.js 24 and npm to run and build AI Adventure locally.

```sh
npm ci
npm run dev
```

Open [the local rehearsal](http://127.0.0.1:5173/) for developer browser checks. Use `node scripts/try-adventure.mjs authoring/templates/starter.json --case authoring/templates/win.case.json` for a deterministic walkthrough. See [local testing](authoring/README.md#test-the-draft-locally). Free-form English play requires explicit live selection.

Try several actions together, such as `take the lamp and light it`. An ordinary fuel warning lets you continue. An obstacle, darkness or an interrupting warning gives you the next decision. In danger, `retreat` tries the way you came in. Use `goals` to review the main objective and any visible optional ones. The journal also shows which optional goals are complete. Use `undo` up to 20 times to revisit choices. A whole order takes one undo. `save` opens a dialog for up to five named saves per adventure and guest, each up to 32 characters. `restore` offers your bookmarks, the starting point and the available safe autosave. `restart` keeps named saves for this story version. `quit` returns home with your game intact.

Local offline and live servers each own a separate PGlite database under the ignored `.local-saves/` directory. The same PostgreSQL adapter runs on the server and in local play. Keep this directory private. It includes active transcripts. Restarting the process preserves saves. A browser cookie identifies the guest for 30 days after activity. Clearing it loses access. Changing a story's content version requires a fresh start for that story. Restart after changing backend or adventure files. Only one server per mode can own the database at a time.

Run commands from the repository root. Use `npm run check` for type checks and `npm test` for a build and offline tests of the engine, API, storage and package. Neither command calls an AI service. The SQL tests exercise the migration, pool and transaction logic. In-memory doubles simulate lost replies and expired sessions. `npm run preview` serves static files only.

### Optional live testing

For [OpenAI play](http://127.0.0.1:5176/), put the restricted Responses credential in the ignored `backend/.env` as `OPENAI_API_KEY`. Run `npm run dev:live` (aliases `dev:tools` and `dev:openai`). GPT-6.1 Terra is the default for live play and evaluations. Plain `npm run dev` stays offline. Set `OPENAI_MODEL` to `gpt-6-luna` or `gpt-5.4-mini` to try another model. The backend sends the same player data as for Gemini. Each provider has its own local save directory and cookie. Switching providers never forwards earlier games.

Live play checks ordered actions one step at a time. Up to five tool calls fit before the last reply. A lookup, retry, interruption or timeout can shorten the move. Undo rewinds that entire move.

With the settings below in the ignored `backend/.env`, run `npm run dev:gemini` and open [the local Gemini game](http://127.0.0.1:5175/). Try “slide the bolt and go south” in The Kite Line. The Toll Bridge tests implied pickups, ambiguous offers and strength. The server sends player input, scene facts and recent dialogue directly to Google Cloud. Keep this private test on loopback.

Use a backend-only `GEMINI_API_KEY` restricted to the Vertex AI endpoint and its `GOOGLE_CLOUD_PROJECT`. Set `GOOGLE_CLOUD_LOCATION=global`, `GEMINI_MODEL=gemini-3.8-flash`, `VERTEX_AI_LLM_REQUEST_TYPE=shared` and `VERTEX_AI_LLM_SHARED_REQUEST_TYPE=priority`. Google can serve a request at standard priority. No key belongs in the browser, in a Vite variable or in Git.

Run `npm run eval:tools -- cases tools` for isolated trials or `npm run eval:tools -- games tools` for complete routes. Limit runs with a pattern such as `npm run eval:tools -- cases tools "^gate-through$" --serial`. Substitute `compact` for `tools` to compare smaller declarations. To select Gemini explicitly use `npm run eval:tools -- cases tools ".*" gemini-3.8-flash`. Run `node --env-file=backend/.env scripts/check-language.mjs containers` for metered basket and jewelry box trials, or use `wording` to check varied commands. To check conversational voice, run `node --env-file=backend/.env scripts/check-conversation.mjs`. Repeat with `games`. Run `node scripts/report-tools.mjs cases-file.jsonl games-file.jsonl` with one pair of completed log files per model. See [the comparison](docs/build-plans/03e-engine-and-adventure-format/PROVIDERS.md).

The local server and evaluations share persistent ledgers under `.local-saves/`. The default ceilings are $10 for Vertex and $7 across OpenAI models, independent of the cloud budget. Requests reserve an estimate first. Missing usage receipts retain that estimate, so the local tally can exceed actual charges. Keep results private.

For the Classic acceptance runs, pass the approved cumulative OpenAI ceiling in USD (up to $10) to `node --env-file=backend/.env scripts/check-classic.mjs LIMIT`. Append route names such as `paper lantern` to run a subset. Substitute `check-instructions.mjs` for the paired prompt comparison or `check-hints.mjs` for hint checks. All three commands with an explicit ceiling use Terra. Without that argument, the hint script honors `EVAL_MODEL` and uses the selected provider’s default ledger limit. These are paid calls. For private play, `npm run dev:live -- --openai-limit=LIMIT` uses that same ledger. Replace `LIMIT` with the approved number. Raising the ceiling does not reset usage.

Build the HTML guides and AI text exports with `npm run docs:build`. The guide covers writing with AI first, then the engine and file format. Only files under `authoring/` supply its content. Use `npm run docs:preview` to serve `dist/authoring` on [loopback](http://127.0.0.1:5192/). This is separate from the game and deployment package.

For offline scenario checks, run `node scripts/check-orders.mjs` with no arguments or with `local-expedition`, plus `node scripts/check-supplies.mjs` and `node scripts/check-discoveries.mjs`.

The individual live checks default to Terra. Set `EVAL_MODEL=gemini-3.8-flash` for the legacy playtest and puzzle check scripts to select Vertex. Metered checks use `node --env-file=backend/.env` before the script path. For example, run `node --env-file=backend/.env scripts/playtest.mjs direct` for the tram or replace `direct` with `treasures` for the cave. Use `scripts/check-orders.mjs` with `singles`, `orders`, `meaning` or `expedition`. Supplies and discoveries take `--live`. The hint and rhythm checks use live calls. Review replies for fairness, continuity, repetition and spoilers alongside the state checks.

`npm ci` also installs the [Turn Zero CLI](https://turnzero.ai/cloud/concepts/turnzero-command/) at the project's pinned version. After a build, use `npm exec -- turnzero hash --path deploy` to inspect the local package without uploading it. No global installation is needed. Review CLI updates alongside the lockfile.

## Hosting and deployment

Turn Zero Cloud hosts the [live site](https://ai-adventure-t9qt7u.ai.host/) and its backend. The [health endpoint](https://ai-adventure-t9qt7u.ai.host/api/health) returns JSON from the [TypeScript handler](backend/functions/api/health.ts).

The tracked manifest still describes the public starter. The game route stays disabled outside a configured development environment. Before [hosting](https://turnzero.ai/cloud/getting-started/deploy-an-application/), follow the [private test plan](docs/build-plans/01-the-last-tram/PLAN.md#5-hosted-testing-and-timeout-protection). A separate development setup needs PostgreSQL, the numbered [migrations](backend/migrations/) in order, a secret `TRAM_INVITE` of at least 24 random characters and a positive `TRAM_CALL_LIMIT` of at most 120. The database counter persists across runs. The handler also requires `TRAM_CALLABLE_ENABLED=true`. Leave it disabled until storage, access checks and gateway support for custom functions are verified. Never publish credentials or local settings.

The hosted development handler defaults to OpenAI Terra. Select `GAME_MASTER_PROVIDER=turnzero` to use the Turn Zero Gemini gateway instead. For OpenAI provide the same backend-only `OPENAI_API_KEY` through the hosting secret store. Reuse this single credential when production is authorized. No environment-specific key names, client keys or automatic provider switching. The current build keeps production play disabled. Confirm provider egress and billing before enabling hosted play.

## Optional Codex integration

If you use Codex, [`.codex/config.toml`](.codex/config.toml) tells it where to find the [Turn Zero MCP server](https://turnzero.ai/cloud/getting-started/connect-your-tool/). To connect, run `codex mcp login turnzero` from the repository root, sign in through your browser, and start a new Codex session.

## License

[MIT](LICENSE)
