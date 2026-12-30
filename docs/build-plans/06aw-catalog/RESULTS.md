# Catalog layout and submissions

AI Adventure Kit commit `9a58d0e` uses the top-level Thinking folders in the Take a Lantern Catalog. The module still supplies the game ID. A submission now needs a cover. Authors can share playtest results without committing test scenarios. The maintainers place approved games on the menu. Classic source review starts in the same catalog pull request and stays separate from the data used by the site.

## Verification

- All 345 tests passed with the catalog. The engine-only run passed 298 tests with one skip. Type checking, guide checks and the installed package test passed.
- Catalog revision `5851939` passed 12 checks. Two additional sample submissions passed review without menu edits. Release validation required their menu entries. Dropping an existing entry failed the review check.
- The website passed 61 checks and 33 preview tests. The home page, public cards, covers, game files and media matched the previous layout byte for byte across 176 files. The four save identities and versions stayed the same.
- An independent review found two tests tied to the initial game count. Both now check the selected games in order. Additional checks reject mixed folder layouts and unapproved Classic games.

These were offline checks with disposable test data. No story, media or Game Master behavior changed. The site can still build its previous catalog pin. Coordinate the updated catalog and site pin when releasing.
