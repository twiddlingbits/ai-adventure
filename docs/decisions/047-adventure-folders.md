# 047 · Keep each adventure together

[Decision 063](063-game-identity.md) supersedes the identity and listing fields for both engines.

[Decision 057](057-thinking-opening.md) supersedes this record on the source of the public Thinking title.

## Why

An author should be able to move an adventure to another checkout without hunting for its cover, updating browser code or copying unrelated drafts. A single Markdown or JSON file cannot carry all the pictures and rehearsal materials conveniently.

## Decision

Give each game a [source folder](../../adventures/README.md). Classic already has a title, premise and ID in its definition. Thinking takes its title from the module and uses a small listing for ID and description. Both can include a public cover. Only explicitly selected source paths appear in the local picker.

Build a private folder of playable files per engine and adventure ID. The combined preview loads those folders through the same readers as the source previews. Packing a ZIP adds a step the engines do not need. Authors can compress a copy themselves.

## Consequences and checks

The menu can display a Classic and a Thinking version of one story side by side. Each version owns its assets, even if both use the same cover. A cover change alone leaves an existing game compatible. Classic still checks its content version. Thinking checks module text and gameplay art.

The public cover is independent of in-game image permissions. Neither building a draft nor listing it grants publication approval. Hosted deployment has a separate selection. Verify source and build equivalence, rebuilds, omitted material and collisions with [folder tests](../../tests/shared/adventure-folders.test.mjs). Verify the public cover and session-only pictures with [browser service tests](../../tests/thinking/illustrations.catalog.test.mjs).

[056](056-package-interfaces.md) updates the folder layout and the public package boundary for three independent repositories.
