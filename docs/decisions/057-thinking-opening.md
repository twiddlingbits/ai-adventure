# 057 · Let the Thinking Game Master open the adventure

[Decision 063](063-game-identity.md) supersedes the source of public identity. The GM still opens the game from the private prose.

## Context

The author used to describe the opening in prose, repeat the panel in a JSON block and assign the opening pictures separately. A Markdown heading controlled what went straight to the player. A single edit could put three descriptions of the opening out of sync.

## Decision

Keep the entire module private. Read public metadata from the listing. Give the GM the first opportunity to narrate, select art and initialize its notebook with the same protocol as a move. The trusted start phase requires a complete scene, an introduction and a playing outcome. Time and progress begin with player actions.

This replaces the opening portions of [044](044-thinking-scene-and-voice.md) and [045](045-illustrated-thinking.md) and the title source in [047](047-adventure-folders.md). The [game flow](../architecture/thinking.md) describes request boundaries.

## Consequences and verification

A new game now needs an assistant or a metered provider, and two openings may differ. Structural validation cannot catch a plausible spoiler. Rehearse the opening as well as the first action. Test repair, duplicate requests, interrupted starts, resume, undo, artwork visibility and the separation between private notes and player text.

Old Thinking saves cannot supply a generated introduction. A separate save hash marks them incompatible. Upgrade the catalog validator and site together with the new adventure format at the next authorized package release.
