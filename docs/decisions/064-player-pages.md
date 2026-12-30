# 064 · Player pages

A host that copies the player's HTML has to update every menu and dialog by hand when the corresponding code changes. A mismatch can leave an audio control or an entire game unusable.

Extend [056](056-package-interfaces.md) with a player HTML export. Derive it from the same Thinking document used for development. [065](065-thinking-only.md) defines the current package boundary. Keep the page wrapper and every dialog. Replace only the header and footer with host slots. A host owns its document head and supplies trusted markup at build time. Private story content never belongs in either slot.

Check the template in a fresh installation, including required element IDs, and run the existing local previews. A consuming app should need no copy of the game controls. See [the ownership table](../architecture/README.md#where-code-belongs).
