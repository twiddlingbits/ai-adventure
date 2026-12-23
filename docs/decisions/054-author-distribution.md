# 054 · Distribute one toolkit for both kinds of adventure

An author needs a folder, the rules for writing it and a way to try it. A site operator also needs branded pages, storage, a reviewed list of games and credentials. Keeping these concerns together made a test of a single adventure depend on unrelated website code.

Use one npm distribution with a command for creating, checking, testing, building and playing a folder. A local assistant can answer the same requests the two existing Game Masters make. The local author explicitly opts into using an API key. Neither the key nor the local conversation belongs in a built game.

Keep examples and synthetic engine tests with this repository. Keep each published story and its walkthroughs together in the catalog. Use one pinned catalog revision to test the engines. Let the website consume an installed toolkit and a reviewed catalog revision. Build the public menu separately from the private gameplay files. Keep site branding, analytics, deployment identity and hosted credentials outside the author distribution.

[055](055-independent-checkouts.md) replaces the engine's pinned checkout with an optional sibling clone. The website still pins its releases.

This extends [042](042-repository-layout.md) and [047](047-adventure-folders.md). The [planned checks](../build-plans/06a-authoring-toolkit/PLAN.md) include an install outside the source checkout, both play modes, known winning routes, rejected submissions and reproducible releases.

[056](056-package-interfaces.md) updates the folder layout and the public package boundary for three independent repositories.
