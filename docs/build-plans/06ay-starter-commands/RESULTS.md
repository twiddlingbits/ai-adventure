# Consistent starter commands

AI Adventure Kit `b1de5ef` and Classic Adventure Kit `524e1d5` both accept `npx -y <package> create <folder>`. AI Adventure Kit now rejects the obsolete `--thinking` flag on both `create` and `guide`. Each new project installs the package locally and records its version. No changes to saves or gameplay were needed.

## What we verified

- Ran both README commands in empty folders against locally packed releases served from a temporary npm registry. Checked each local command, help, version, guide, checks and tests. Both Orchard editions accepted piped commands and passed all four walkthroughs. The AI package check also exercised an assistant turn.
- Independent review identified that npm can report success after writing only a lockfile. Both generators now verify the installed version, executable and lockfile. Package tests cover failed installation and refusal to overwrite an existing folder.
- AI Adventure Kit passed 345 checks, the authoring guide check and the installed package test. Classic Adventure Kit passed 240 checks, 41 historical cases in each of four modes, the browser checks and the installed package test.
- The catalog submission guide lists the project files to leave out. A clean checkout at `466dab1` passed 14 catalog checks and all 28 walkthroughs for each Classic Hollow edition.
- Take a Lantern `3708dcb` generated 30 pages from both local packages. Its 64 site checks and 46 preview checks passed with the site's pinned catalog. Chrome copied the correct prompts and opened the setup links at 390, 800 and 1280 pixels.

The website change remains on a local branch until both updated packages are published. Update its dependency pins and rerun the checks against the actual releases before deployment.
