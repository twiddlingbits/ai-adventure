# 004 · Keep one authoritative state per playthrough

**Accepted · 18 December 2026**

## Context

A conversation can describe the past, invent a success or refer to a future the player has undone. Network retries can arrive after the game has advanced.

## Decision

Each run starts from an adventure definition. The server owns the current snapshot and revision. Record a scoped fact with what ends it. Use history for continuity. Derive legal changes and the player view from the snapshot. Commit each accepted turn, reply and request receipt together. A retry returns the original result.

## Consequences

A fresh model can pick up the story. The transcript cannot grant inventory or permissions. When undo and restore arrive, restore linked facts, discoveries and relevant history together while advancing the server revision. Never ask the model to recreate state.

## Step 2B application

Use a guest cookie to select a set of independent runs. Keep one undo point, a safe point and the active turn history. Read the story version before interpreting a command. Use one short database transaction to reserve a turn and another to commit it after inference. A rewind invalidates the former branch's receipts and any outstanding lease. Replay an intact receipt with the same visible transcript window, even if another command has since moved that window forward. An expired receipt or stale revision cannot apply a move a second time.

## Verification

Test a lost reply after a transfer, a delayed result after restart and a seated player after recent dialogue expires (now modeled by [Decision 028](028-player-and-position.md)). In 2B test stale requests after undo. Later verify that repairing a damaged latch and then undoing restores the damage and its restrictions.
