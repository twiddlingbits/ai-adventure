# 063 · Keep identity in the game and the listing with the catalog

This decision replaces the identity and listing fields in [047](047-adventure-folders.md) and [057](057-thinking-opening.md). Both the folder layout and GM opening remain in force.

## Context

Authors can distribute a game without a menu. A hosting site needs a public description and estimates. A title can change, and two games can have the same title. Deriving identity from a title on every load would break references after a rename and could join unrelated games.

## Decision

Classic keeps `id` and `title` in `adventure.json`. Thinking requires the same fields in a two-line YAML header between `---` lines in `module.md`. The private prose below the header goes to the GM. The loader reads no instructions from that prose. The module text hash covers the normalized body. Other compatibility checks, including media, still apply.

The toolkit writes the initial ID once using the chosen folder name. Preserve it when moving, retitling or listing the adventure. A host identifies an adventure by engine and ID and rejects duplicates within a shelf. Separate editions in the same engine need distinct IDs. Save compatibility remains a separate question.

For Take a Lantern, supply a complete `listing.json` with only `description`, `difficulty` and `duration`. A cover is optional. A standalone game can omit both files. Another host can supply its own listing for the same game. The host derives the play format from in-game illustrations, playable audio and live speech availability. Cover art alone never makes a game illustrated.

## Consequences and verification

The engine-specific handlers each supply their cards. The Classic host supplies a map of public listings keyed by ID. Website packaging must keep the initial HTML, static fallback and interactive cards consistent when the published package and catalog pins change. No source module or rule goes in a public card.

Check [folder and metadata tests](../../tests/shared/adventure-folders.test.mjs), the installed toolkit and both editions of a shared title. Check title and listing changes separately from changes to gameplay. The [publishing guide](../../authoring/PUBLISH.md) describes the files authors submit.
