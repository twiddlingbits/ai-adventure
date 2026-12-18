# Engine

The TypeScript engine takes an adventure definition, current state, player input and a Game Master adapter. It checks actions and produces the next state and reply. The caller owns sessions, persistence and retry handling.

Import `initialState`, `scene` and `play` from `index.ts`. The scripted Game Master covers the local demo's common commands and paraphrases. Run `node --test engine/tests/*.test.ts` from the repository root with Node 24 to exercise both routes and the modified adventure fixture.

The [architecture rules](../docs/architecture/) keep the engine usable in local tests and future authoring tools. Extension work is deferred until [after Step 9](../GAME_REQUIREMENTS.md#appendix-b-adventure-extensions).
