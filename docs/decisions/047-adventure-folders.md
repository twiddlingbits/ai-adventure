# 047 · Keep each adventure together

[Decision 063](063-game-identity.md) supersedes the identity and listing fields.

[Decision 057](057-thinking-opening.md) supersedes this record on the source of the public Thinking title.

## Why

An author should be able to move an adventure to another checkout without hunting for its cover, updating browser code or copying unrelated drafts. A single Markdown file cannot carry all the pictures and rehearsal materials conveniently.

## Decision

Give each game a [source folder](../../examples/README.md) containing its module, optional media and test scenarios. The [listing and cover](../../authoring/PUBLISH.md#write-a-catalog-listing) can travel with it. Only explicitly selected source paths appear in the local picker.

The installed toolkit builds each game in a private `dist/thinking/<id>/` folder beside the source folder by default. Use the same readers for source and built games. Authors can compress a copy themselves.

## Consequences and checks

Each adventure owns its assets. A cover change alone leaves an existing game compatible. Check the module text and gameplay media when restoring a save.

The public cover is independent of in-game image permissions. Neither building a draft nor listing it grants publication approval. Hosted deployment has a separate selection. Verify source and build equivalence, rebuilds, omitted material and collisions with [folder tests](../../tests/adventure/adventure-folders.test.mjs). Verify the public cover and session-only pictures with [browser service tests](../../tests/adventure/illustrations.catalog.test.mjs).

[056](056-package-interfaces.md) updates the folder layout and the public package boundary for three independent repositories.
