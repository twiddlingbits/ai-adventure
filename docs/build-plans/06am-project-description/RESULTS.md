# Describing AI Adventure

[The shared reference](../../project-description.md) explains what authors can do themselves, how they can use a desktop assistant and how each engine resolves a move. The project README, npm README, authoring introduction and package description use the approved language.

## Verification

- Engine commit `3ab9432` passed 1,169 tests. The installed toolkit test checks that the reference matches the source and the agent instructions link to it. Both starter adventures passed installation checks. The documentation check passed.
- Independent review caught a relative link that worked only after installation. The package build now rewrites that link so readers can open the reference both on GitHub and in the installed package.
- The update in `da77f48` adds search terms. The packed metadata contains all 20 distinct keywords. The public repository topics were read back after updating them.
- The catalog passed nine checks and 24 Classic cases in a clean checkout. The website passed 55 tests and the combined preview passed five checks. The writing guide links opened both starter guides in Chrome. The page fit at 390, 800 and 1280 pixels. The About source and rendered page were unchanged.

## Next release

Include these changes in the next version of the toolkit. Verify the npm description, keywords, README and packaged reference. The website release should use that verified version for the author guides. No story files, save formats or game rules changed.
