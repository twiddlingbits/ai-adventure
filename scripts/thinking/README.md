# Play a Thinking adventure

These commands assume an engine checkout. Run `npm ci` first. Examples using published games also need a [separate catalog checkout](../../README.md#test-with-the-published-games). For standalone play see [the toolkit guide](../../authoring/README.md#playtest-your-own-adventure). You can use your coding assistant without an API key or choose paid OpenAI play with a private `.env` beside the story.

**You can try any idea you can describe.** The Game Master reads a short adventure and remembers what you changed in a private notebook. Classic uses checked game actions. Thinking lets the model judge the consequences and write down what changed.

**Starting a Thinking adventure with OpenAI is a paid request.** The Game Master reads the private module, tells the opening in the author's chosen voice and supplies the first scene. Each restart generates a new opening. An opening or move usually takes one request. Up to three private tool calls and one correction can raise that to five. Reading the scene, undoing a move and resuming a saved game reuse the accepted result for free.

## Play in the browser

From the project root, run `npm run dev:thinking`. Open the address printed in your terminal (normally `http://127.0.0.1:5188/`). Try the included text adventures *The Bell in the Fog* and *The Night Post*. A sibling [catalog](https://github.com/twiddlingbits/ai-adventure-catalog) adds illustrated adventures.

To try both engines, run `npm run dev:adventures`. This rebuilds the catalog and [additional local games](../../examples/local-menu.json) on startup. Open the combined menu at the address printed in your terminal (normally `http://127.0.0.1:5203/`).

During Thinking play, use **Game Master** to switch between **Astra** (low reasoning effort), **Terra High** and **Terra Low**. The choice applies to the next move and is remembered in this browser. Switching preserves the notebook and costs nothing. All three choices share the browser play budget. Classic keeps its own provider settings and spending limit.

A new browser starts with Astra. To change the initial choice, run `npm run dev:thinking -- terra-high` or `npm run dev:thinking -- terra-low`. A saved browser preference takes precedence. Open **Menu** to turn **Fast mode** on or off. It starts on, and the browser remembers your choice. It costs twice the Standard rate per token on these models. The server records the tier OpenAI actually served.

- Check the scene for the current location, exits, inventory and goals. In text-only stories on a narrow screen, open the location above the story. Reading the panel is free.
- Select an **Exits** button to try that route as a normal paid move. A blocked exit can still stop you. Any text you were composing stays in the input.
- Type a move and press Enter. You can ask a question, try something unexpected or describe several actions in order.
- Refresh in the same browser to resume. Undo returns to before the last change. Starting a new journey replaces the active game. The local diagnostic history remains.
- **Paid and recorded.** OpenAI receives the full adventure and, during play, the current scene, notebook, last two exchanges and current move. The first moves also include the opening. Use fictional details only. The local server records accepted commands, replies, changes to the notebook, attempted corrections, errors and request usage. Other browsers get their own games.
- A confirmed failure leaves the move editable. If the connection drops, retry the same request to find out whether it already succeeded. An unverified cost pauses that game. Starting over never clears the spending meter.

### Pictures in The Dragon’s Small Lair

The [module](https://github.com/twiddlingbits/ai-adventure-catalog/blob/main/thinking/the-dragons-small-lair/module.md) and [picture list](https://github.com/twiddlingbits/ai-adventure-catalog/blob/main/thinking/the-dragons-small-lair/images/images.json) contain spoilers. Try the game first. To check the timed choices with a model, run `node scripts/thinking/rehearse-guide.mjs terra dragon` or replace `terra` with `astra`. Both use paid standard service and synthetic commands. Keep the output private.

### Pictures in Telling the Bees

The Game Master chooses the opening view, gate and orchard variants, objects and discoveries from the [picture folder](https://github.com/twiddlingbits/ai-adventure-catalog/tree/main/thinking/telling-the-bees/images/). Select a picture for a free close-up. **Examine**, **Pick up** and **Drop** each send a paid move. Drag to a heading or empty space to transfer an item, or onto a different object to try **Use on…**. On a phone, choose **Use on…** from the first picture. A door symbol and its text exit send the same move. Check **Puzzles solved so far** after a success and after undo.

To test the other theme, change `theme` in `images.json` from `storybook` to `journal` in a disposable checkout. Restart your rehearsal server and start a fresh game. See the [picture guide](../../authoring/thinking/README.md#illustrate-your-adventure). Terminal games and paired text trials ask the Game Master for a text-only scene.

### Pictures in The Hollow That Answers

For a paid rehearsal using synthetic commands, run `node scripts/thinking/rehearse-guide.mjs terra hollow` or substitute `astra`. Keep the output private. Check that examining the notebook leaves the hidden marks unreadable. Watch the lamp and the light in the room separately. When the last unit burns on the ledge, both the lamp and the ledge go dark. Daylight keeps the hut visible, and the freed sunstone can light the vault. The return route and the end of the expedition have separate pictures.

## Play in a terminal

```powershell
node --env-file=game-server/.env scripts/thinking/play.mjs astra
node --env-file=game-server/.env scripts/thinking/play.mjs terra post
```

The default story is *The Bell in the Fog*. `post` selects *The Night Post*. Either model can play either game. Launching the command immediately requests a paid opening. Use `:scene` to check the current place, exits, inventory and objectives for free. Use `:undo` to go back or `:quit` to leave. A paid `:restart` replaces your game only after the new opening succeeds. A terminal story lives in memory and leaves no disk transcript. All five adventures use [the same Game Master prompt](../../game-server/thinking/game-master.md) and ordered edits. The old full-rewrite and separate editor implementations are preserved in Git at `321c1b9`.

## What runs where

| File | Purpose |
| --- | --- |
| [Modules](../../game-server/thinking/story-modules.mjs) | Select [stories](../../examples/thinking/), read the public ID and title from the [header in `module.md`](../../authoring/thinking/MODULE.md#write-for-the-game-master) and give the GM the private prose below it. A standalone game needs no [catalog listing](../../authoring/PUBLISH.md#write-a-catalog-listing). |
| [Game Master](../../game-server/thinking/game-master.mjs) | Send the current situation to the model. Validate its response and request one repair when an edit or scene fails. |
| [Editor](../../engine/thinking/notebook-edits.mjs) and [session](../../engine/thinking/session.mjs) | Apply text edits in order and save one complete move. Neither knows the puzzles. |
| [Browser assets](../../player/thinking/) and [HTTP adapter](../../game-server/thinking/http.mjs) | Present two explicitly selected games on loopback. Serve only named assets, including shared styling. |
| [Private store](../../game-server/thinking/session-store.mjs) | Commit browser progress and the audit together. Write a separate local review copy after commit. |
| [Paired trials](../shared/compare-modes.mjs) | Run the same [synthetic commands](../../tests/shared/cases/paired-stories.mjs) through Classic and Thinking. This evaluator alone imports Classic rules. |

The local server writes a private SQLite file and a disposable `review-<run>.jsonl` per journey beneath `.local-saves/thinking/`. Inspect a copy of a review file. Never open a second database client against the preview. A record includes story and module hash, request time, model, proposed changes, corrections, cost, final notebook, public scene, reply and outcome. The private history includes earlier branches after undo. There is no transcript download endpoint. A cookie can last 30 days. Local records remain on disk after it expires.

## Where to edit a rehearsal

Each adventure keeps synthetic moves and expected results in its own `tests/` folder. The shared scripts select cases explicitly. Adding a file never starts a paid run.

| Adventure | Cases |
| --- | --- |
| [The Bell in the Fog](../../examples/thinking/bell-in-the-fog/tests/) | `normal`, `followup` and `favor` (Moss lends a hat) |
| [The Night Post](../../examples/thinking/the-night-post/tests/) | `delivery` (the terminal `post` group) and `privacy` |
| [Telling the Bees](https://github.com/twiddlingbits/ai-adventure-catalog/tree/main/thinking/telling-the-bees/tests/) | `smoker`, `discovery`, `pickup` and `use` |
| [The Dragon’s Small Lair](https://github.com/twiddlingbits/ai-adventure-catalog/tree/main/thinking/the-dragons-small-lair/tests/) | `illustrations` (the `dragon` rehearsal) |
| [The Hollow That Answers](https://github.com/twiddlingbits/ai-adventure-catalog/tree/main/thinking/the-hollow-that-answers/tests/) | `identity` and `illustrations` (the `hollow` rehearsal) |

In `illustrations.json`, each step begins `from` the opening (`start`) or a position named earlier with `save`. Use `text` for a typed move, `exit` to follow a marker or `use` to combine two objects by their current public names. Fork a saved position to test another outcome. The generated notebook stress test and the ferry examples for the guides stay in [shared fixtures](../../tests/thinking/cases/).

The runners record each generated opening separately with `phase: "start"` and its own receipts. Check the introduction and panel for consistency and spoilers. Midstory cases can supply a synthetic scene and notebook to skip the earlier moves. Expected pictures and answers stay in the tests.

## Reproduce the tests

Use Node 24. `npm run test:thinking` runs offline without credentials. Live use requires the project's existing server key and private ledger. The following examples use paid OpenAI requests and print private synthetic notes. Keep that output outside Git. Do not feed human transcripts into an evaluation.

```powershell
node scripts/shared/compare-modes.mjs terra classic decoy wind silence
node scripts/shared/compare-modes.mjs terra thinking decoy wind silence
node scripts/shared/compare-modes.mjs astra thinking --cache-eval custody
node scripts/thinking/rehearse-guide.mjs astra
node scripts/thinking/rehearse-guide.mjs astra smoker
node scripts/thinking/rehearse-guide.mjs terra discovery
node scripts/thinking/rehearse-guide.mjs astra use
node scripts/thinking/rehearse-guide.mjs astra pickup
node --env-file=game-server/.env scripts/thinking/evaluate.mjs terra post
node --env-file=game-server/.env scripts/thinking/evaluate.mjs terra pattern
```

Omit the case names in paired trials for all routes. Classic uses its real callable tools. Thinking uses ordered edits and the public scene. The guide rehearsal tests the same improvised solution under two different sets of author instructions, then checks names, a favor and a sealed parcel. It uses the 04D allowance. Other terminal groups are `normal`, `followup`, `stress` and `favor`. [04B](../../docs/build-plans/04b-incremental-notebook/RESULTS.md) explains the dense notebook and [04C](../../docs/build-plans/04c-thinking-web/PLAN.md) explains the paired tests.

The illustrated `smoker`, `discovery` and `use` runs share a separate $3 evaluation allowance (04G). The `use` run requests Fast mode and reuses the object names from the model's scene. Check the cold and lit smoker, the key on the gate, the full basket and three individual knocks. Inspect the numbered successes and the served tier. Browser play uses its own allowance.

The optional `smoker` case runs only the illustrated Bees puzzle with Astra or Terra. Check the replies as well as the pictures. A request to light the smoker should prompt a question without naming the solution or continuing to the yard. A follow-up about a coal or a direct request to use the stove should work.

The `discovery` case checks when the page and the low view appear. Looking around the kitchen, entering the yard and examining the white hive should reveal neither. Examining the straw hive should also add a route through the hedge.

Use `--cache-eval` immediately after `thinking` to charge the separate $10 [04D evaluation](../../docs/build-plans/04d-thinking-cache/PLAN.md) allowance. This flag only selects a budget. The checked-out adapter determines the request layout. Every current Thinking client uses the same explicit cache boundary.

The local meter reserves an upper bound before each request. Browser play and the original paired evaluations have separate cumulative $5 limits. Terminal runs share the earlier $2.50 allocation. All require the original project meter with at least the recorded 04A closing balance. A fresh clone can run offline checks. Never reset the ledger. These limits do not change the provider's billing settings.
