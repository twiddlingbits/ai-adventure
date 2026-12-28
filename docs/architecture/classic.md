# Classic architecture

Use these rules when planning, reviewing or changing the system. The diagram and checked action loop describe Classic. The [Thinking rehearsal](thinking.md) tests a prose module and a notebook in isolation. Both use the [execution lifecycle](execution-lifecycle.md) as the standard for resolving a command.

![A turn from the browser through the backend, engine, adventure definition, storage and Game Master](turn.svg)

The backend supplies the adventure, current state and Game Master to the engine. The engine checks the proposed action and computes the outcome. The backend commits the state and reply together and returns a player-visible view. The arrows show how information flows during play. They do not imply that the engine imports the backend or the adventure file.

[Classic acceptance](../decisions/038-classic-acceptance.md) compares equivalent effects and provider behavior across the same cases. Keep independent creation, live evaluations and human play evidence separate.

## The engine runs on its own

The engine must be able to play an adventure without the website, Turn Zero, a database or a live model. An engine test supplies a story, scripted model responses and in-memory state. The local website and hosted backend share a PostgreSQL adapter. The local preview connects to a disk-backed PGlite database over a loopback socket. Tests use a separate disposable database, including a temporary directory for process restart checks. Hosted verification must still cover network, TLS, pooling and multiple workers.

| Component | Owns | Boundary |
| --- | --- | --- |
| Engine | Game state, legal actions, Game Master briefings and adventure validation | Never import the browser, hosting code, a provider SDK or a specific built-in adventure into the engine. |
| Adventures | Story definitions, clues, conditions and consequences | The caller loads the selected story. [Test games and catalog games](../../examples/) have separate folders and explicit server-side selection. Changing the required bell count and its clue changes only adventure data. |
| Backend | HTTP, access checks, persistence and calls to the AI provider | Pass the engine only the facts and services it needs. Keep HTTP and credentials here. |
| Website | The prompt, transcript and player-visible state | Send intent and display confirmed results. Share only browser-safe contracts. Never bundle the full story or private state. |
| Authoring | Creator guides, templates, validation and playtesting tools | Reuse the engine's format and behavior. Never depend on a player's hosted save. |

**From Step 1**, include an offline engine playthrough in `npm test`. Start without a browser, server, credentials or network. Win with scripted responses, then change the clue and required ring count in a fixture and prove the new rule holds. Check the engine's imports during review. These checks protect [the decision to keep the engine portable](../decisions/001-engine-independence.md).

**Format 27.** [Decision 050](../decisions/050-classic-offstage.md) gives portable objects one state for absence. Interactions and world rules commit transfers in whole groups. Each new copy starts at its declared defaults. Undo recovers up to 40 meaningful commands, including an ending, with no special safe point attached to item loss.

**Shared rules in format 26.** [Decision 048](../decisions/048-classic-world.md) adds an optional world owner to the existing phases. One snapshot determines eligibility. World property rules can run together. The first eligible world move takes precedence over a location move. A selected automatic move with `overrideRequestedMove` can replace requested travel. Only the chosen destination gets an arrival. See the [approved order](execution-lifecycle.md).

A declared integer can supply a running score and rank independently of a win, loss or voluntary quit. SCORE reads it without a step. An authored quit is a regular action. Use a single verb without a target for a spell or call for help. Keep that form distinct from refusal guidance for an absent object.

A validated random assignment advances the private sequence even on a repeated value. The engine takes a seed for reproducible tests. The backend chooses a fresh seed for a new game and saves the original opening with the run and its bookmarks. Recover the same sequence and opening on restore. Only the resulting public facts go to the client and Game Master.

**Format 20.** [Decision 032](../decisions/032-global-timing.md) advances properties across locations. Settle one turn end after an order with steps and before the next turn start. Keep remote effects private.

**Format 19 (historical).** Follow the [execution lifecycle](execution-lifecycle.md) and [Decision 031](../decisions/031-execution-lifecycle.md). End-of-step conditions read the same post-action facts in the origin. Apply travel once, enter, react, settle endings and refresh the briefing. Preserve one recovery boundary per command. Earlier format notes below describe history where this supersedes them.

**Format 18 (historical).** [Decision 030](../decisions/030-step-timing.md) advances each eligible `onTurnStep` rule once per resolved action, including observations and blocked attempts. Controls, model lookups and retries never spend a step. A location can move a player who spends a step there. Skip arrivals and never chain moves. Prepare the next turn once and keep its automatic effects in the same recovery boundary. Return ordered facts and relevant narration guidance, including after defeat, without giving the model more actions. Keep visibility, physical reach and drop destination independent for sublocations. Refresh the scene between actions.

**Format 17.** [Decision 029](../decisions/029-movement-and-consequences.md) keeps blocker previews read-only and commits the first refusal consequence only on an attempt. Resolve authored movement in the same step as other changes. Entry rules cannot trigger another move. Validate each alternative in its enclosing context. Movement changes placement once. Derive encounter location from the referenced object. Resolve new layers, costs, reactions and danger before results and endings. A portal never grants a return path.

**Format 16.** [Decision 028](../decisions/028-player-and-position.md) separates player properties from placement. Resolve at most one parent for scope. Keep exact position in the save and derive shared visibility, conditions and travel for every client and model. Never parse sitting or standing in code.

**Format 15.** [Decision 027](../decisions/027-objectives.md) keeps only lasting objective discoveries in saved state. Derive visible goals and completion from the same facts for the player and Game Master. Keep scoring and termination in endings.

**Format 14.** [Decision 026](../decisions/026-action-parameters.md) makes parameters action-local. Share the same validated definitions across the engine, author runner and model adapters. Publish descriptions and allowed input types. Keep correct answers, blockers and private state out of schemas. Only an authored effect can persist a value.

**Format 13 (historical).** Today's maintenance rules run globally unless guarded by a condition such as `at`. Follow the [execution lifecycle](execution-lifecycle.md) for `onTurnStepEnd` and `onPropertyChange`.  [Decision 025](../decisions/025-automatic-properties.md) replaces the separate supply state, drain and refill mechanisms. Evaluate one batch of local step effects after the primary action. Evaluate every `onChange` rule against the same post-cost state. A `becomes` test compares a Boolean or integer with its value before the action. Ordinary guards test current facts. Apply a single layer of reactions before action results and endings. Only explicitly labeled numbers are gauges. Preserve player visibility, interruption, retry and undo boundaries.

**Integer properties (from format 11).** [Decision 024](../decisions/024-integer-properties.md) replaces standalone counters. Store checked integer and Boolean properties together. Resolve only declared paths. Use exact values or comparisons in conditions, and allow `crosses` only in the result of a write to that integer. Allow fixed typed assignments, including groups. Preserve the private threshold, restricted tool arguments and public repetition count.

**Format 10 (historical).** [Decision 023](../decisions/023-conditional-results.md) separates changes from their public results. Select one `onSuccess` observation from the post-action state. Give counters and objects distinct IDs. Resolve dotted reads against the owner. Derive a counter’s `value`, `partial` and `complete` from its count and limit without adding mutable state. Limit `justCompleted` to the counter this action advanced. Keep private rules out of the model briefing and share only the chosen observation and actual repetitions. Use explicit blockers to prevent repetition.

**Format 9.** [Decision 022](../decisions/022-containers-and-effects.md) derives container contents from placement. Use the same action checks for generated operations and authored rules. Suppress defaults when an author provides a replacement. Validate every effect before applying a group, then resolve costs, endings and observations once. Spending an item preserves its identity and undo history.

**Blockers.** [Decision 021](../decisions/021-blockers.md) uses the first matching blocker on an interaction, route or pickup. Keep mandatory reach checks independent of author text. Only an explicit first blocker for an unreachable target can advertise a remote refusal. Never expose concealed contents or evaluate private local obstacles from afar.

**Endings and scenery.** [Decision 019](../decisions/019-endings.md) centralizes victory, defeat and scoring. Resolve endings after each step and its costs, before accepting another operation. A successful interaction ID is local to that step. Never expose unused endings. [Decision 020](../decisions/020-object-descriptions.md) selects a single visible description after placement and light checks. Use the same public facts in the scene and the briefing.

**Conditions.** [Decision 017](../decisions/017-condition-syntax.md) gives authors direct property comparisons and paired condition names. Accept a single condition object or an all-of list in every condition field. Normalize for evaluation without mutating the draft. Preserve source paths in validation and author reports. See [Decision 018](../decisions/018-single-condition.md). [Decision 016](../decisions/016-named-properties.md) uses declared Boolean properties and target-local `set` effects. Keep property keys private. Read inventory through `carrying`, route visibility through `visibleIf` and obstacles to crossing through `blockers`. Validate author fields in the engine and project them into the established Game Master vocabulary. Keep reference reports local to the author. They may include hidden answers. Use the existing state, visible scene and authored observations when testing ways to describe a change. A location detail with `about` shares an already public observation with lit examination of a fixed object at that location. Narrative text never establishes a placement or unlocks a route. See [decision 015](../decisions/015-authoring-rules.md).

## The Game Master interprets player language

[037](../decisions/037-portable-containers.md) permits portable containers. Derive visible contents and reach from the parent’s current position and access policy. A single item has one position, including while its container moves. Never flatten stored contents into direct inventory or permit nested containers.

[036](../decisions/036-classic-language.md) asks first whether existing public facts suffice. Format 25 uses action meanings, a stable primary goal, one voice and ordinary operation failures. Only objects and routes supply aliases. Protect hidden state, exact clues and mandatory warnings.

Handle exact shortcuts such as `i`, `inv`, a bare direction and a numbered choice locally. For a pending choice, accept a unique display label or public object name. A private action ID alone cannot resolve a choice. Send free-form instructions to the Game Master intact. It decides whether the player is asking a question, describing a method or requesting several actions. There is no offline English interpreter. A case supplies explicit steps through one tool loop per order or recorded replies. Generate choices from public differences. Never display a private reference or model instruction as a choice.

**Step 3C.1 direction.** Let the Game Master decompose the instruction into meaningful actions, one at a time. The backend handles native tool messages and limits. The engine supplies a typed public vocabulary and resolves one operation against the current draft. Returns include observable facts, changes, newly available options and mandatory stops. Rebuild the vocabulary after each ruling. A request to use one identifiable item includes the necessary pickup. Use the ordinary take and its consequences unless the interaction already handles the object directly. Leave puzzle decisions to the player. Keep the engine independent of model APIs and English grammar. See [006](../decisions/006-language.md), [007](../decisions/007-callable-tools.md) and [008](../decisions/008-implied-pickup.md).

Separate [placement, visibility and reach](../decisions/010-visible-and-reachable.md). Make every scene, tool list and ruling agree on the same state. A successful opening can add an object to the next call. A blocked crossing ends the order. Shared turn assembly preserves the confirmed steps and their observations, including drops at intermediate locations. Older observations never authorize another action.

**Object transfers.** [Decision 034](../decisions/034-object-transfers.md) uses object parameters for additional roles, containers with optional constraints and an authored `moveObject` destination. Validate all placements together. Keep `movePlayer` on the approved travel schedule.

[Automatic transfers](../../authoring/classic/FORMAT.md#automatic-transfers) select an explicit list or all portable object IDs before filtering by placement. A source can match a named room or any loose placement with `anyRoom`. Check simultaneous rules for competing sources even when their conditions differ. The selected items use the existing group checks, timing and Undo.

**Tool references.** [Decision 033](../decisions/033-shared-verbs.md) requires a unique pair of `verb` and `targetId` in format 22. For actions with targets, share verbs across different objects. Use that same pair for authored interactions, briefing entries and tool arguments. Keep `id` for the object itself. Use a route ID for movement and an object ID for other targeted actions. Translate at the model boundary so the adventure, engine state and public client protocol need no duplicate names.

Use [callable tools](../decisions/009-live-tools.md) for all live free-form play. Bare direction shortcuts normally display the resolved scene without contacting Gemini. A callable loss may receive one final narration with no tools. Preserve the authored defeat in the resulting scene and use the complete engine account on failure. Verify newly visible targets, hidden information, player agency, stops, retry, receipt and undo with the [3C.1 checks](../build-plans/03c1-callable-tools/PLAN.md). Use [live examples](../../scripts/classic/check-orders.mjs) for judgment and recorded actions for deterministic checks.

[Decision 011](../decisions/011-provider-turns.md) keeps provider differences in backend message handling. The server defaults live play to OpenAI GPT-6.1 Terra, allows explicit Gemini selection and discloses the provider in the catalog. No provider switch on failure. Up to five sequential operations can fit in six model requests including the reply. A read or retry consumes a slot. Use the same 25-second deadline for the whole conversation. Recover once from confirmed progress, including any partial result at a call limit.

**Step 3E.2 direction.** [Decision 013](../decisions/013-author-testing.md) gives deterministic author checks the same actions, visibility, stops and undo boundaries as play. Keep test vocabulary out of adventure files. Use explicit operations or recorded tool exchanges for local checks. Recorded requests never reserve paid calls or fall back to a network. Author tools can display the briefing and tool results for a local draft. Keep expectations, hidden rules and developer diagnostics out of the playing model's input and the public protocol. Preserve the original request, ordered calls and their public results, and the full current briefing when managing context. Keep the opening and newest scene. The 9,000-character opening budget includes the command and briefing. Trim history first. If the command and scene alone still overflow, the adapter can omit carried objects and their contents, mark `inventoryComplete` false and offer the full pack via `inspect`. Keep older public receipts without their superseded briefings. A duplicate cites the original ruling and allowance while the latest scene and allowance remain authoritative. Measure both provider envelopes before reserving a request.

**Tool validation.** [Decision 014](../decisions/014-tool-corrections.md) allows up to two argument corrections per turn. Use the current public tool contract to explain what failed before execution. Keep earlier rulings, remaining limits and one undo. Revalidate the next call normally. Never correct a game refusal, bypass a stop or expose a private rule.

**Request limits.** The callable loop allows six requests and 25 seconds. Each serialized request must fit 60,000 characters. An interpretation or hint request gets at most 17 seconds. A narration-only shortcut gets at most seven seconds within its deadline. Where enabled, one timeout or truncation retry is possible before an accepted operation with at least seven seconds left. Retries and up to two argument corrections spend request slots. A server claim lasts 35 seconds. See [callable](../../game-server/classic/ai/callable.ts), [shortcut narration](../../game-server/classic/ai/gemini.ts) and [claim handling](../../game-server/classic/game-api.ts).

### A hint gets a separate model request

[Decision 035](../decisions/035-contextual-hints.md) keeps the solution outlines introduced in format 24 private. Finish the control first. Only the isolated hint writer receives the visible unfinished objectives’ outlines, current public facts, recent exchanges and previous hints. It has no tools or continuation. Only the delivered sentence goes into ordinary history and the journal. Use the existing meter and retry contract. No game clock or discovery changes.

## The result comes before the story

**From Step 2A.1**, the engine resolves the player's intent into a structured result. Distinguish the action, observable events and lasting changes. Build the Game Master's English briefing from that result, the current scene and relevant author direction. Keep hidden rules private. A reply cannot change the world. See [decision 002](../decisions/002-action-results.md).

Keep a discovery’s meaning separate from a required quotation. Carry each through the step that revealed it and remember the evidence independently of prose. Evaluate the meaning of a retelling. Check exact wording only for required quotations and separately delivered interrupting warnings.

Verify each ruling, the context provided before and after it, the displayed reply and the saved state separately. A repeatable action can succeed after its one-time reward is exhausted. A failed transfer must preserve the item. A narration timeout must still deliver the confirmed facts once. Use [the Step 2A.1 checks](../build-plans/02a1-game-master/PLAN.md#4-tests-that-can-change-the-decision) before promoting full narration.

## One engine and one record of the world

Starting equipment uses the ordinary held positions from setup onward. Keep the authored order in the definition and read current possession from the run. An opted-in inventory command is a local observation. The panel and model inspection only read the scene. A resolved step carries its public object target, verb and ruling into every world stage. These facts expire after the step. A story that requests exact wording uses the same engine reply assembled for offline play, including warnings and endings.

[World rules](../decisions/051-classic-step-resolution.md) use the same object placements as player actions. After ordinary blockers, `world.onMoveAttempt` can test the requested destination using the starting state. The first matching result ends this read-only check. The engine computes [player sight](../decisions/052-classic-visibility.md) from illumination and personal abilities. The public scene exposes `canSee`. The Game Master receives the same view with `dark` when sight fails. After movement and entry, `world.onStepResolved` runs ordered stages at the settled position. Each stage checks all its subjects against one snapshot before applying changes. Reactions and endings follow the last stage. The backend saves previous rooms, authored properties and the random sequence with the rest of the turn. The author describes pursuit and encounters with these rules.

[Decision 012](../decisions/012-route-conditions.md) applies the same principle to exits and payments. A route’s visibility and its passage checks answer separate questions. Derive both from the current state. Use current possession for recoverable transfers. For a spent fare use an explicit paid property and consume the item in the same ruling.

- [Shared rules](../decisions/003-shared-rules.md) keep Classic adventures on the same checked operations. See [039](../decisions/039-thinking-experiment.md) for the Thinking trial. Replay a changed puzzle and renamed entities with the same engine.
- [Playthrough state](../decisions/004-playthrough.md) governs what can happen. Verify state, response and receipt agree through retries, restart and undo. The [run record](../../game-server/classic/playthrough.ts) keeps up to 20 undo points, 80 visible turns and 80 retry receipts. Five named saves compare names without regard to case. Restoring starts a branch without the previous undo history. A saved partial order retains its own linked undo point.
- [Adventure data](../decisions/005-adventure-boundary.md) cannot grant permissions. Validate the definition and check the allowed games in each package. Preserve compatibility from the first customer release.

## The deployment package has its own layout

The [authoring toolkit](../../toolkit/README.md) includes the runtime and browser player. The engine repository builds its local player in `dist/local/`. The separate Take a Lantern repository compiles that runtime with its own guest handlers, database adapter, templates and approved [catalog](https://github.com/twiddlingbits/ai-adventure-catalog/). It owns the Turn Zero manifest and deployment checks. Only route entries go under `functions/`. Game definitions, model instructions and service code stay in server-side `lib/`.

Keep Classic engine and integration tests in [tests/classic](../../tests/classic/). The [shared suites](../../tests/shared/) cover boundaries between modes.

## Future mobile client

Add `mobile/` alongside `player/` only when native development starts. Both consume the player-facing [turn contract](../../game-server/classic/protocol.ts) and the same backend. Keep requests and results plain JSON. A client in another language can implement the same protocol. Keep markup, cookies and device-specific behavior out of saved game state and engine code.

The current HTTP endpoint enforces browser origin and session checks. Add a separately authenticated mobile transport when needed, with the same ownership and retry rules. Preserve browser protections. Plan API compatibility for older installed versions then. After linked saves exist, test a web-to-mobile handoff and stale submissions from both clients.
