# 065 · Keep one adventure format in AI Adventure

> This record describes the original command. The current CLI uses `aak create <folder>` and `aak guide` without an engine flag. Follow the [current `aak` setup](../../README.md#create-a-game-from-the-terminal) for new projects.

[Decision 067](067-repository-layout.md) supersedes the internal folder convention. The Thinking format and session behavior still apply.

## Context

An author of a traditional puzzle can specify its solution in prose. An author of an open-ended RPG can invite the Game Master to invent alternatives. Both use the same module, notebook, player and server. Maintaining a separate rule language here gave authors two incompatible sets of setup, testing and integration instructions.

## Decision

AI Adventure supports Thinking. Create a story with `ai-adventure create <folder>`. The optional `--thinking` flag selects the same starter. Keep the [puzzle guide](../../authoring/PUZZLES.md) and the [RPG guide](../../authoring/RPG.md) as two styles of play. Reject unsupported story formats. Preserve the existing Thinking paths, package exports and session behavior.

This supersedes the parallel layout in [042](042-repository-layout.md) and narrows the package interfaces in [056](056-package-interfaces.md) and [064](064-player-pages.md). Git revision `7eaa52e` preserves the previous source, specifications, decision records and milestone evidence. Keep the original numbers for continuity.

## Consequences and verification

Treat this as a breaking package change for consumers of removed entry points. A site or catalog that depends on them must stay on its compatible release until its own migration is tested. Coordinate the website’s guide generation, story links, player and game handlers with the catalog validator and the package release. Keep existing sessions and saves intact. There is no automatic conversion.

Check the development examples and a compatible sibling catalog. Install the packed toolkit outside the repository. Check its exports, guides, starter, private preview, story build and embedded player. Verify rejected inputs, retry, undo and save recovery. See the [development workflow](../development.md).
