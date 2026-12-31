# Guide and starter checks

*Closing Time* is the single starter and worked example for an AI Game Master. New drafts use the [starter module](https://github.com/twiddlingbits/ai-adventure-kit/blob/89159b12e8bddba0725c5fe8ab1fce74a3d9d22f/toolkit/templates/thinking/module.md). A packaging test checks that the [worked example](https://github.com/twiddlingbits/ai-adventure-kit/blob/89159b12e8bddba0725c5fe8ab1fce74a3d9d22f/authoring/thinking/RPG.md#a-complete-module) matches the generated draft. The opening now describes the ferry pulling away and leaves the captain’s hearing for the player to discover. Existing drafts are unchanged.

An independent review found outdated examples, broken links, mismatched media fixtures and duplicate image instructions. We corrected them. The documentation check, type checks, all 345 regressions and the installed toolkit tests passed. A fresh installation ran the example host with no live calls. The picker returned 200, a cross-origin request returned 403 and the private module returned 404.

The local candidate and the previous public package each contain 144 files. The starter, guides, README and version changed. The Windows build also gave the lantern image a different generated filename and updated its references. No runtime JavaScript changed.

Take a Lantern passed 59 tests on its published dependencies. The combined local preview built 30 guide pages and passed 20 tests with both revised kits. Scripted checks used disposable data. No human playthrough of the new opening or live Game Master assessment of issues, entertainment or optional challenges is claimed here.

These are local results. Public package, tag, catalog pin and website release checks belong to the release step.

## Starter rename

The starter shipped as *Closing Time* in 0.6.3. Its new name is *The Last Ferry*. The starter, worked module, rehearsal checklist, app examples and automated installation checks now use `the-last-ferry` as the example folder and ID. Existing drafts keep their original names and IDs.

The local package passed 345 regression tests, the guide checks and the installed starter rehearsal. The local website preview passed 30 tests. A scan of the 144 package files and 30 generated guide pairs found no stale title or folder references.
