# Engine

The TypeScript engine takes an adventure definition, current state, player input and a Game Master adapter. It checks actions and produces the next state and reply. The caller owns sessions, persistence and retry handling.

Import `initialState`, `scene` and `play` from `index.ts`. The scripted Game Master covers the local demo's common commands and paraphrases. Run `node --test engine/tests/*.test.ts` from the repository root with Node 24 to exercise both routes and the modified adventure fixture.

The [architecture rules](../docs/architecture/) keep the engine usable in local tests and future authoring tools. Extension work is deferred until [after Step 9](../GAME_REQUIREMENTS.md#appendix-b-adventure-extensions).

## Choosing actions during a turn

The live `GameMaster.converse` callback receives the original input and a function that checks one public operation. An `inspect` read leaves the turn alone. Each attempted action runs through the same resolver as an offline proposal. The returned `Evidence` contains the current briefing, remaining limits and any mandatory stop. A transport failure before a ruling leaves the save untouched. After a ruling, the engine can return the confirmed steps with a factual reply. The caller checks its lease before committing.

The [Gemini adapter](../backend/ai/callable.ts) handles Gemini messages and matching call IDs. The [synthetic trials](../scripts/tool-cases.mjs) use independent starting snapshots and expected states. See the [comparison](../docs/build-plans/03c1-callable-tools/RESULTS.md) for the reasons behind this choice.

## Step 2A.1

The loader accepts format 3 only. Use `locations` for the map, `startingLocation` for the player and an object’s initial placement, and `inside` for an object in a container. A live position uses `location`. Earlier saves and drafts are incompatible. Start a fresh run.

Each game supplies a premise and voice. Add short optional guidance to a location, object or interaction. Keep secrets out of guidance and aliases. Examining an object can reveal its exact inscription. A `discover` effect can instead earn an observation with optional direction or an exact quotation. See the [format guide](../authoring/FORMAT.md). Use a fixed object with `seat: true` to support sitting. A seated character stays in the same location with the same reach.

An `advance` effect names an observable event such as “The bell rings”. The engine adds the requested count. Use `repeat: "stop"` to disable the action at completion. With `repeat: "continue"`, supply an `after` observation that describes what stays true on later attempts. A failed prerequisite can specify a separate event (a click) and a reason (an empty slot).

Use `resolveProposal(adventure, state, proposal)` to test a ruling independently of the model. It returns the proposed state, observations, event where applicable, required literal, relevant guidance and fallback reply. Keep that state private. For a local drop, name the held target with `method: "drop"` and `destination: "here"`. An unrecognized destination uses `"unknown"` and an optional short description. Descriptions never grant an effect.
