# 001 · Keep the game engine independent

**Accepted · 18 December 2026**

## Context

The website needs to run many adventure files. Creators will want to check puzzles and replay turns without deploying a site or paying for AI calls. If a rule depends directly on a browser, hosted session or model provider, every playtest needs that infrastructure.

## Decision

Keep the engine in a top-level TypeScript directory. The caller supplies the adventure and services the engine needs. The backend connects it to Turn Zero and Gemini. A local test or authoring tool can supply alternatives. The website renders only the view intended for the player.

## Consequences

The first implementation must define a small boundary for model calls and state handling. The build must package modules from multiple source directories. In return, the same engine can run in the hosted game and in a local test. Keep one npm project until there is a concrete need for separate packages.

A future mobile app can share the backend and player-facing protocol with the web client. The server remains responsible for game state and AI access even if the two clients use different sign-in methods.

## Verification

The [Step 1 plan](../build-plans/01-the-last-tram/PLAN.md#6-verification-before-live-play) requires a complete offline playthrough and a changed puzzle using the same engine. Review new dependencies against the [architecture rules](../architecture/).
