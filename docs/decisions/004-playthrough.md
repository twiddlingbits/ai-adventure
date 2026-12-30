# 004 · Keep one authoritative state per playthrough

**Accepted · 18 December 2026**

## Context

A conversation can describe the past, invent a success or refer to a future the player has undone. Network retries can arrive after the game has advanced.

## Decision

Each run starts from a module. The server owns the current snapshot and revision. Record a scoped fact with what ends it. Use history for continuity. Check notebook edits and derive the player view from the snapshot. Commit each accepted turn, reply and request receipt together. A retry must never repeat a committed move.

## Consequences

A fresh model can pick up the story. The transcript cannot grant inventory or permissions. On undo, restore linked facts, discoveries and relevant history together while advancing the server revision. Never ask the model to recreate state.

## Application to Thinking

Use the [browser session](../architecture/thinking.md#browser-rehearsal) to reserve a turn before inference and validate the revision on commit. A stale revision cannot apply another move. Replaying an accepted request returns the current view, even after undo. Keep the introduction, notebook, scene, outcome and relevant discoveries together.

## Verification

Test a lost reply after a transfer, a delayed result after restart and a promise that survives several more exchanges. Test stale requests after undo. Check that undoing a repair restores the damage and its consequences.
