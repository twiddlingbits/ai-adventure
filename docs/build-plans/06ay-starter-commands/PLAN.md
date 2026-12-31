# Consistent starter commands

An author should be able to start either adventure in a new folder with `npx -y <package> create <folder>`. The package name selects the engine. The author can then use the project's own tools without a global installation.

1. Remove the redundant `--thinking` option from AI Adventure Kit. Keep *The Last Ferry* as its starter. Give Classic Adventure Kit a matching command that copies both editions of *The Orchard*.
2. Create a private npm project with a local installation of the exact package version that created it. Include instructions, tests and a lockfile. Refuse to overwrite existing folders. Leave the editable files and explain how to retry if installation fails.
3. Document `check`, `test`, `play` and `guide` from the game folder. Keep each developer kit's prompt in its own authoring guide. Generate the Take a Lantern prompts from those guides and clarify which files belong in a catalog submission.
4. Install both packages from local archives in empty folders. Check the documented commands, error cases, existing games, website prompts and guide links. Keep the live website on its current releases until both new packages are available.

This changes project setup. The game rules, player experience and save formats stay the same.
