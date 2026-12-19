# AI Adventure

AI Adventure reimagines classic text adventures and tabletop role-playing for the AI era. Players describe what they want to do in their own words. A Game Master interprets and narrates, while the engine keeps the facts straight.

**Current status** · [Step 3C.1](docs/build-plans/03c1-callable-tools/RESULTS.md) adds a private preview where the Game Master can act, see what changed and continue the player's order. *The Hollow That Answers* is the first [catalog adventure](adventures/catalog/). *The Last Tram* and *The Toll Bridge* are [private test games](adventures/test/). All three are playable locally. No game has been publicly released.

## Find your way around

- [Game requirements](GAME_REQUIREMENTS.md) describe the experience, game rules and playable steps. The requirements and plans contain puzzle spoilers.
- [Build plans](docs/build-plans/) preserve each milestone's plan and eventual results.
- [Architecture](docs/architecture/) describes the boundaries between components. [Decision records](docs/decisions/) explain why we chose them.

| Directory | Purpose |
| --- | --- |
| [engine](engine/) | Reusable game rules and Game Master logic, independent of hosting |
| [adventures](adventures/) | Private test games and website catalog stories |
| [authoring](authoring/) | [Write with AI](authoring/README.md), [design and playtesting](authoring/PRINCIPLES.md), [live walkthrough](authoring/TRAM.md), [engine diagrams](authoring/ENGINE.md) and [format reference](authoring/FORMAT.md) |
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

Open [the local game](http://127.0.0.1:5173/) on the same machine. Choose a story and try `look`. The offline Game Master recognizes a limited set of phrases. Try `help` or `inventory`. Use `exits` and `goals` for orientation, `journal` to recall discoveries and `hint` to ask for help one level at a time. A full solution requires explicit confirmation.

Try up to three actions together, such as `take the lamp and light it`. An ordinary fuel warning lets you continue. An obstacle, darkness or an interrupting warning gives you the next decision. In danger, `retreat` tries the way you came in. Change focus with `back to main quest` or `resume side quest` without moving. Use `undo` to reverse the last command that changed the world or revealed a clue, including a fatal move. Use `restore` to return to the last safe point before danger or victory, or to the beginning if none exists. Use `restart` to replace just this run.

Local offline and live servers each own a separate PGlite database under the ignored `.local-saves/` directory. The same PostgreSQL adapter runs on the server and in local play. Keep this directory private. It includes active transcripts. Restarting the process preserves saves. A browser cookie identifies the guest for 30 days after activity. Clearing it loses access. Changing a story's content version requires a fresh start for that story. Restart after changing backend or adventure files. Only one server per mode can own the database at a time.

Run commands from the repository root. Use `npm run check` for type checks and `npm test` for a build and offline tests of the engine, API, storage and package. Neither command calls an AI service. The SQL tests exercise the migration, pool and transaction logic. In-memory doubles simulate lost replies and expired sessions. `npm run preview` serves static files only.

### Optional live Gemini testing

**Private callable-tools preview.** With the local server settings below in the ignored `backend/.env`, run `npm run dev:tools` and open [the tool preview](http://127.0.0.1:5175/). Try The Kite Line with “slide the bolt and go south” and undo once. The Toll Bridge tests ambiguous offers, item handling and a strength requirement. The local server sends scene facts, recent dialogue and commands directly to Google Cloud. It keeps separate saves and a separate cookie. Never expose this server or its files to the network.

Use a backend-only `GEMINI_API_KEY` restricted to the Vertex AI endpoint and its `GOOGLE_CLOUD_PROJECT`. Set `GOOGLE_CLOUD_LOCATION=global`, `GEMINI_MODEL=gemini-3.8-flash`, `VERTEX_AI_LLM_REQUEST_TYPE=shared` and `VERTEX_AI_LLM_SHARED_REQUEST_TYPE=priority`. Google can serve a request at standard priority. No key belongs in the browser, in a Vite variable or in Git.

Run `npm run eval:tools -- cases paired` for matched trials or `npm run eval:tools -- games paired` for whole routes. Replace `paired` with `tools`, `compact` or `baseline` to select one path. A final ID pattern limits the trials, for example `npm run eval:tools -- cases paired "^gate-through$" --serial`. The comparison and local preview both spend real money. They share a persistent $5 experimental allowance under `.local-saves/`. This local safety limit reserves before each request and retains the full estimate for calls without usage receipts. It is independent of the provider's monthly cap. Keep synthetic results and local saves private. The preview does not switch providers on failure.

With [local Turn Zero credentials](https://turnzero.ai/cloud/guides/run-your-application-on-your-machine/) provisioned in the ignored `deploy/.env`, run `npm run dev:live`. Open [the local Gemini game](http://127.0.0.1:5174/) on this machine. Anyone with access to this computer can play while it runs. Keep the server on loopback and avoid port forwarding. This mode sends player input, relevant scene facts and recent dialogue through Turn Zero to Gemini and spends account allowance. Its 80-call limit persists across process restarts and games. A typical move uses two calls. A timeout or cut-off during interpretation can use one extra call within the same 25-second budget. Local controls use none.

Build the HTML guides and AI text exports with `npm run docs:build`. The guide covers writing with AI first, then the engine and file format. Only files under `authoring/` supply its content. Use `npm run docs:preview` to serve `dist/authoring` on [loopback](http://127.0.0.1:5192/). This is separate from the game and deployment package.

Run `node scripts/check-orders.mjs` to compare ordered commands to individual actions offline. With an authorized allowance, `node --env-file=deploy/.env scripts/check-orders.mjs singles` checks live single-action interpretation. Replace `singles` with `orders` to check multi-action play including narration.

Run `node scripts/check-discoveries.mjs` for synthetic discovery, sound and ending checks. Add `--live` with the same authorized environment for Gemini and `--recheck` for the smaller follow-up. Check the actual prose for timing, source, rhythm, order, variety and spoilers. State checks and exact inscription checks cannot grade those qualities.

For cave checks, run `node scripts/check-supplies.mjs` and `node scripts/check-orders.mjs local-expedition` offline. Use the same local environment file with `--live` after the supplies script or `expedition` after the orders script for metered tests. Use `node --env-file=deploy/.env scripts/playtest.mjs treasures` for a complete live side quest.

For a metered, synthetic playtest, run `node --env-file=deploy/.env scripts/playtest.mjs direct`. Cave routes are `echo`, `notebook` and `scenery`. Other tram scenarios are `detour`, `nine`, `clue`, `continuity`, `agency`, `blocked`, `talk` and `variety`. In `variety`, review four unsuccessful moves together for specificity and repetition, then check whether the traveler leaps aboard. Its repeated-opening check is an evaluation aid only. The [command fixtures](adventures/test/the-last-tram/commands.json) keep the nine-turn route consistent across engine, retry and live checks. A final argument selects `world` (default, whole replies in the adventure's voice), `guided` (also include local notes), `baseline` (factual reply with optional reaction), `hybrid` or `selective`.

Use `node --env-file=deploy/.env scripts/compare-narrators.mjs intent` for ten interpretation checks. Replace `intent` with `writing world 1` for 28 replies from fixed rulings. Run `node --env-file=deploy/.env scripts/check-rhythm.mjs` for 21 live performance and near-miss probes. Run `node --env-file=deploy/.env scripts/check-orders.mjs meaning` for 14 live interpretation checks covering questions, alternative methods, repetition and compound requests. These isolated probes measure the first interpretation without automatic retries. The `scripts/check-hints.mjs` evaluation checks indirect questions, declined help and local commands through the same gateway. Repeat with `baseline` and `guided` and trial `2` for the [blind comparison](docs/build-plans/02a1-game-master/PLAN.md#compare-writing-before-changing-defaults). An optional final model ID overrides narration only. Check pricing and available allowance first. Each run has a separate call limit. The playtest script permits one retry after an interpretation timeout. During play the server can retry interpretation once before showing an error. A failed narration falls back to confirmed events. These are comparisons of model behavior and speed, with no guarantee of identical wording. Review the results for fairness, clues and repetition before drawing conclusions.

`npm ci` also installs the [Turn Zero CLI](https://turnzero.ai/cloud/concepts/turnzero-command/) at the project's pinned version. After a build, use `npm exec -- turnzero hash --path deploy` to inspect the local package without uploading it. No global installation is needed. Review CLI updates alongside the lockfile.

## Hosting and deployment

Turn Zero Cloud hosts the [live site](https://ai-adventure-t9qt7u.ai.host/) and its backend. The [health endpoint](https://ai-adventure-t9qt7u.ai.host/api/health) returns JSON from the [TypeScript handler](backend/functions/api/health.ts).

The tracked manifest still describes the public starter. The game route stays disabled outside a configured development environment. Before [hosting](https://turnzero.ai/cloud/getting-started/deploy-an-application/), follow the [private test plan](docs/build-plans/01-the-last-tram/PLAN.md#5-hosted-testing-and-timeout-protection). A separate development setup needs PostgreSQL, the numbered [migrations](backend/migrations/) in order, a secret `TRAM_INVITE` of at least 24 random characters and a positive `TRAM_CALL_LIMIT` of at most 120. The database counter persists across runs. Leave live calls disabled until access checks and storage are verified. Never publish credentials or local settings.

## Optional Codex integration

If you use Codex, [`.codex/config.toml`](.codex/config.toml) tells it where to find the [Turn Zero MCP server](https://turnzero.ai/cloud/getting-started/connect-your-tool/). To connect, run `codex mcp login turnzero` from the repository root, sign in through your browser, and start a new Codex session.
