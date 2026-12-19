# 002 · Resolve the action before telling its story

**Accepted for Step 2A.1 · 18 December 2026**

## Context

A bell can ring after the tram arrives. The original rule reports a blocked action while the written reply describes a sound. Comparing the inventory and objective cannot tell the Game Master what the player heard. Directing the Game Master to repeat a fixed sentence can hide that mismatch.

## Decision

Separate an author's description, enforceable rules and guidance. The engine checks a proposed action, records its result and builds a fresh, player-safe briefing with the world, tone and relevant context. Keep an observable event distinct from any lasting change. Let the Game Master write the whole in-world reply when [evaluations](../../GAME_REQUIREMENTS.md#a6-testing-the-game-master) support it. Prose has no authority over state. Preserve the intended method and destination even when the game cannot represent them. A different legal action still requires the player's intent.

## Consequences

A new model can improve the writing without redefining the adventure. When narration goes wrong, check the context, direction, tool support and model before adding constraints. Keep checks for game invariants independent of model quality. The same result must support offline play and a factual fallback. Keep required quotations precise. Preserve a useful failure reason. A narration problem must never repeat an operation. The [portable engine](001-engine-independence.md) remains independent of the provider.

## What counts as an observation

A fallback can be useful to a player without being a fact the Game Master must repeat. Three different failed attempts all began with the same quip when the engine supplied it as an observation. Send an empty list for an uneventful attempt, plus the actual outcome, the original words and the current scene. Keep genuine obstacles, event counts and discoveries. Review consecutive turns for repetition. An outcome such as boarding leaves room for how the player boarded.

## Verification

Use [the tram comparison](../build-plans/02a1-game-master/PLAN.md#4-tests-that-can-change-the-decision) to test blocked, successful, repeated and unsupported actions. Inspect which facts reach the model. Score the words a player reads even when the model returns a correct outcome label.
