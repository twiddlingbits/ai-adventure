# Engine

This is where the reusable TypeScript game engine will live. It takes an adventure definition, current state and player input and produces a checked outcome. The same engine must work for a tram station, a cave or a pitch meeting.

As the game grows, keep state and action rules in `core/`, Game Master briefings and interpretation in `gm/`, and adventure types and validation in `format/`. Keep engine tests here. Add each part when a playable step needs it.

The [architecture rules](../docs/architecture/) keep the engine usable in local tests and future authoring tools. Extension work is deferred until [after Step 9](../GAME_REQUIREMENTS.md#appendix-b-adventure-extensions).
