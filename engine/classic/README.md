# Classic engine

For adventures with starting equipment or precise command timing, see the [file options](../../authoring/classic/FORMAT.md#the-adventure-file). `startingInventory` sets initial held positions. `inventoryTakesStep` makes the standalone inventory command an observation. A story can use `drop.blockers` for a refusal, test `system.targetId` and `system.result` in resolved stages and set `verbatim` to keep the engine's exact action replies.

The TypeScript engine takes an adventure definition, current state, player input and a Game Master adapter. It checks actions and produces the next state and reply. The caller owns sessions, persistence and retry handling.

Import `initialState`, `scene` and `play` from `index.ts`. Use explicit operations through `GameMaster.converse` for deterministic play tests. Run `node --test tests/classic/engine/*.test.ts` from the repository root with Node 24 to exercise routes and adventure fixtures.

The [architecture rules](../../docs/architecture/) keep the engine usable in local tests and future authoring tools. Extension work is deferred until [after Step 9](../../GAME_REQUIREMENTS.md#appendix-b-adventure-extensions).

## Choosing actions during a turn

The `GameMaster.converse` callback receives the original input and a function that checks one public operation. An `inspect` read leaves the turn alone. Live and deterministic tests go through the same operation checks. The returned `Evidence` contains the current briefing, remaining limits and any mandatory stop. A transport failure before a ruling leaves the save untouched. After a ruling, the engine can return the confirmed steps with a factual reply. The caller checks its lease before committing.

The [callable adapter](../../game-server/classic/ai/callable.ts) handles OpenAI and Gemini exchanges with matching call IDs. The [synthetic trials](../../tests/classic/cases/tool.mjs) use independent starting snapshots and expected states. See the [comparison](../../docs/build-plans/03c1-callable-tools/RESULTS.md) for the reasons behind this choice.

## Adventure format

The loader accepts format 27 only. Each resolved player action advances one step. See the [execution lifecycle](../../docs/architecture/execution-lifecycle.md) for step end, travel, entry and property reactions. Controls and model reads do not. Earlier saves and drafts are incompatible. Start a fresh run. Use `locations` for the map, `startingLocation` for the player and an object’s initial placement, and `inside` for an object in a container. A live position uses `location`.

Fixed and portable containers can use `"container":{}` and a declared open property. For a lidless basket use `"container":{"access":"always"}`. Contents follow their parent while `carrying` tests direct possession. See [decision 037](../../docs/decisions/037-portable-containers.md) for pickup into a required container. The engine offers lid actions and deposits through the same callable interface as story actions. See [decision 034](../../docs/decisions/034-object-transfers.md) for transfers and container restrictions. See [decision 050](../../docs/decisions/050-classic-offstage.md) for explicit system destinations, spending a carried item and issuing a fresh copy.

Define one stable main objective and up to eight conditional optional goals in [objectives](../../authoring/classic/FORMAT.md#objectives). Only lasting reveals need saved IDs. Derive optional completion from world facts. A private `gmSolution` outline is available to the hint writer for an eligible goal.

Put wins, losses and voluntary quits in the ordered `endings` list. Choose either fixed victory points or a `scoring` property with optional ranks. SCORE is a free read. Test the resulting world with `if` or a just-completed interaction with `after`, or combine them. A terminal interaction such as boarding the tram can omit its effect when an unconditional ending covers it.

A verb with no target stands alone. For actions on objects, identify the interaction by its `verb` and `targetId` pair. The Game Master sees that pair and its `gmActionMeaning` when the target is available. Object and route aliases help resolve references.

Use [world rules](../../authoring/classic/FORMAT.md#shared-rules-and-chance) for shared clocks and automatic moves. A selected move can set `overrideRequestedMove` to replace successful travel. For repeatable chance use `rnd` or `brnd` in a set effect. The private sequence advances only when the effect applies. Offline play uses seed zero by default. Browser sessions start with a fresh seed.

Each game supplies a premise and one `gmVoice`. Add short optional narration guidance to a location, object or interaction. Keep secrets out of public wording. To change position within a room, define a location with `parentLocation` and use ordinary movement. Share the room’s surroundings and keep the exact position in the save. The optional `player` record shares property rules with objects. See [decision 028](../../docs/decisions/028-player-and-position.md).

An object’s `discovery` list can include one exact inscription. A `discover` effect supplies a single observation. Both use `text` and optional `verbatim`. Only a paraphrasable effect can add guidance to its text. The journal remembers the original words. See the [format guide](../../authoring/classic/FORMAT.md).

Give a visible object an optional ordered `descriptions` list. Use the first matching detail, with an optional unconditional line last. For loose portable objects, `unmoved` distinguishes original placement from a later drop in the same location.

Declare Boolean or nonnegative integer properties on each object. An interaction can `set` a declared property on its target. Conditions read the exact name with `{"gate.open":true}`. A test like `{"gate.open":{"becomes":true}}` catches the opening step in `onPropertyChange` or in the opening action’s `onSuccess`. Lidded containers use `open`. Always-open and deposit-only containers have no lid state. Authors choose names for other properties. An interaction can declare typed parameters. Only an explicit `valueFrom` assignment copies a parameter into state. See [decision 026](../../docs/decisions/026-action-parameters.md). Follow the [execution lifecycle](../../docs/architecture/execution-lifecycle.md) for timing and visibility. Use paired tests such as `carrying` and `notCarrying` to check inventory. A route’s `visibleIf` decides whether it appears.

Put ordered `blockers` on a route or interaction and `take.blockers` on an object. Each blocker needs `if` and `text`. The first match supplies the refusal. A list of conditions within one rule means every test must hold. Use `anyOf` to accept one of several single tests. A local refusal can change a property on an actual attempt. Preview checks never apply consequences. An interaction can add a local `failureEvent`, such as a bell clicking. The engine always checks reach. See [decision 021](../../docs/decisions/021-blockers.md) for public remote refusals and the distinction between storage and reach.

Use `moveObject` to transfer an object and `movePlayer` to relocate the player. Both destinations are fixed in the adventure. Entry rules can change a property once per new layer. A moving threat follows ordinary placement. See [decision 029](../../docs/decisions/029-movement-and-consequences.md).

Give each assignment, movement or adjustment interaction an `onSuccess` string or ordered list. Discovery and ending-only actions supply their own text and forbid `onSuccess`. After costs, the engine chooses the first matching entry and stops. Only the final entry omits `if`. Use `increment` to add the requested count to an integer property, or `set` to assign a fixed value of the declared type or copy a parameter via `valueFrom`. A comparison like `{"bell.ringCount":{"crosses":"threshold"}}` reports an upward crossing once. The tool returns `performedCount` for the current successful increment. A safe cumulative total is separate. See [decision 024](../../docs/decisions/024-integer-properties.md).

Use `resolveProposal(adventure, state, proposal)` to test a ruling independently of the model. It returns the proposed state, observations, event where applicable, required literal, relevant guidance and fallback reply. Keep that state private. For a local drop, name the held target with `method: "drop"` and `destination: "here"`. An unrecognized destination uses `"unknown"` and an optional short description. Descriptions never grant an effect.
