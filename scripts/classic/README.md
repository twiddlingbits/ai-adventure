# Play a Classic adventure

These commands assume an engine checkout. Run `npm ci` first. Examples using published games also need a [separate catalog checkout](../../README.md#test-with-the-published-games). For standalone play see [the toolkit guide](../../authoring/README.md#playtest-your-own-adventure). You can use your coding assistant without an API key or choose paid OpenAI play with a private `.env` beside the story.

You only need Node.js 24 and npm to run and build AI Adventure locally.

```sh
npm ci
npm run dev:classic
```

For the offline rehearsal, open the address printed in your terminal (normally `http://127.0.0.1:5173/`). Both `npm run dev:classic` and `npm run dev` step through [The Last Tram](../../examples/classic/the-last-tram/tests/demo.case.json). The [browser adapter](rehearsal.mjs) matches recent replies to the recorded turns. Free-form English play requires explicit live selection.

To check one adventure offline, pass its source folder to `npm run test:adventure`. The [runner](try-adventure.mjs) replays the folder’s `tests/*.case.json` files against its rules. It stops at the first failure. Use `--case` and `--trace` to inspect a single path.

```sh
npm run test:adventure -- authoring/classic/templates
node scripts/classic/try-adventure.mjs authoring/classic/templates/starter.json --case authoring/classic/templates/tests/win.case.json --trace
```

See [local testing](../../authoring/classic/README.md#test-the-draft-locally) for case formats and examples. Keep reusable tools here and each game’s cases and optional `tests/commands.json` in its own source folder.

In Journey Notes, **This location** lists the objects you can see in the room. **Inventory** lists what you carry. A closed opaque container hides its contents.

Try several actions together, such as `take the lamp and light it`. An ordinary fuel warning lets you continue. An obstacle, darkness or an interrupting warning gives you the next decision. In danger, `retreat` tries the way you came in. Use `goals` to review the main objective and any visible optional ones. The journal also shows which optional goals are complete. Use `undo` up to 40 times to revisit choices. A whole order takes one undo. `save` opens a dialog for up to five named saves per adventure and guest, each up to 32 characters. `restore` offers your bookmarks and the starting point. `restart` keeps named saves for this story version. `quit` returns home with your game intact.

Local offline and live servers each own a separate PGlite database under the ignored `.local-saves/` directory. The same PostgreSQL adapter runs on the server and in local play. Keep this directory private. It includes active transcripts. Restarting the process preserves saves. A browser cookie identifies the guest for 30 days after activity. Clearing it loses access. Changing a story's content version requires a fresh start for that story. Restart after changing backend or adventure files. Only one server per mode can own the database at a time.

Run commands from the repository root. Use `npm run check` for type checks and `npm test` for a build and offline tests of the engine, API, storage and package. Neither command calls an AI service. The SQL tests exercise the migration, pool and transaction logic. In-memory doubles simulate lost replies and expired sessions. `npm run preview` serves static files only.

## Optional live testing

For live play with OpenAI, put the restricted Responses credential in the ignored `game-server/.env` as `OPENAI_API_KEY`. Run `npm run dev:live` (aliases `dev:tools` and `dev:openai`) and open the address printed in your terminal (normally `http://127.0.0.1:5176/`). GPT-6.1 Terra is the default for live play and evaluations. Plain `npm run dev` stays offline. Set `OPENAI_MODEL` to `gpt-6-luna` or `gpt-5.4-mini` to try another model. The backend sends the same player data as for Gemini. Each provider has its own local save directory and cookie. Switching providers never forwards earlier games.

Live play checks ordered actions one step at a time. Up to five tool calls fit before the last reply. A lookup, retry, interruption or timeout can shorten the move. Undo rewinds that entire move.

With the settings below in the ignored `game-server/.env`, run `npm run dev:gemini` and open the address printed in your terminal (normally `http://127.0.0.1:5175/`). Try “slide the bolt and go south” in The Kite Line. The Toll Bridge tests implied pickups, ambiguous offers and strength. The server sends player input, scene facts and recent dialogue directly to Google Cloud. Keep this private test on loopback.

Use a backend-only `GEMINI_API_KEY` restricted to the Vertex AI endpoint and its `GOOGLE_CLOUD_PROJECT`. Set `GOOGLE_CLOUD_LOCATION=global`, `GEMINI_MODEL=gemini-3.8-flash`, `VERTEX_AI_LLM_REQUEST_TYPE=shared` and `VERTEX_AI_LLM_SHARED_REQUEST_TYPE=priority`. Google can serve a request at standard priority. No key belongs in the browser, in a Vite variable or in Git.

Run `npm run eval:tools -- cases tools` for isolated trials or `npm run eval:tools -- games tools` for complete routes. Limit runs with a pattern such as `npm run eval:tools -- cases tools "^gate-through$" --serial`. Substitute `compact` for `tools` to compare smaller declarations. To select Gemini explicitly use `npm run eval:tools -- cases tools ".*" gemini-3.8-flash`. Run `node --env-file=game-server/.env scripts/classic/check-language.mjs containers` for metered basket and jewelry box trials, or use `wording` to check varied commands. To check conversational voice, run `node --env-file=game-server/.env scripts/classic/check-conversation.mjs`. Repeat with `games`. Run `node scripts/classic/report-tools.mjs cases-file.jsonl games-file.jsonl` with one pair of completed log files per model. See [the comparison](../../docs/build-plans/03e-engine-and-adventure-format/PROVIDERS.md).

The local server and evaluations share persistent ledgers under `.local-saves/`. The default ceilings are $10 for Vertex and $7 across OpenAI models, independent of the cloud budget. Requests reserve an estimate first. Missing usage receipts retain that estimate, so the local tally can exceed actual charges. Keep results private.

For Classic acceptance runs, pass the approved cumulative OpenAI ceiling in USD (up to $100) to `node --env-file=game-server/.env scripts/classic/check-routes.mjs LIMIT`. Append route names such as `paper lantern` to run a subset. Substitute `check-instructions.mjs` for the paired prompt comparison or `check-hints.mjs` for hint checks. All three commands with an explicit ceiling use Terra. The route and instruction scripts require a limit. Without that argument, the hint script honors `EVAL_MODEL` and uses the selected provider’s default ledger limit. These are paid calls. For private play, `npm run dev:live -- --openai-limit=LIMIT` uses that same ledger. Replace `LIMIT` with the approved number. Raising the ceiling does not reset usage.

For offline scenario checks, run `node scripts/classic/check-orders.mjs` with no arguments or with `local-expedition`, plus `node scripts/classic/check-resources.mjs` and `node scripts/classic/check-discoveries.mjs`.

## More evaluations

The individual live checks default to Terra. Set `EVAL_MODEL=gemini-3.8-flash` for the legacy playtest and puzzle check scripts to select Vertex. Metered checks use `node --env-file=game-server/.env` before the script path. For example, run `node --env-file=game-server/.env scripts/classic/playtest.mjs direct` for the tram or replace `direct` with `treasures` for the cave. Use `scripts/classic/check-orders.mjs` with `singles`, `orders`, `meaning` or `expedition`. Resource and discovery checks take `--live`. The hint and rhythm checks use live calls. Review replies for fairness, continuity, repetition and spoilers alongside the state checks.

The engine’s local build goes to `dist/local/`. The private Take a Lantern project handles Turn Zero packaging and publication.
