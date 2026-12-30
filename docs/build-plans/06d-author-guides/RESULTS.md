# 06D · Author guides

The [guide](../../../authoring/README.md) starts with a desktop AI assistant and a short starter prompt for each engine. The 13 packaged chapters include separate guides to playtesting, publishing, illustrations and the Classic turn lifecycle. The website uses the exact installed npm version in both prompts and builds the guide from that release. The engine repository stores the guides as Markdown.

## What changed

- Classic starts with a puzzle and links to design advice, the tram walkthrough, timing and a task-based JSON reference. The package includes the approved [execution lifecycle](https://github.com/twiddlingbits/ai-adventure/blob/7eaa52e5372e33613696ccd285e3e65050993d96/docs/architecture/execution-lifecycle.md) verbatim after page metadata. The spec did not change.
- Thinking starts with an illustrated scene. The guide covers lighting, changing objects, reverse views, consistent viewpoints, handouts and what players can actually see. Tests exercise both directions of the Bees orchard with different gate and swarm states.
- The publishing guide compares local play, submission to Take a Lantern, independent hosting, Electron and mobile. It explains who supplies the Game Master and which files reach players.
- The website groups chapters by engine. The Classic reference keeps each field, type, explanation and example together on small screens. The site changes live in Take a Lantern.
- Two regression cases found while checking the lifecycle are fixed in `19566ee`. When a lookup leaves room for only four more calls, the narrator now receives the turn-end result before speaking. A fixture that finds no eligible neighbor keeps its previous room.

## Evidence

The Classic reference test checks 216 option names from declarations and validator lists. It guards against omitted terms. Runtime tests and manual review cover their meaning. The installed guide test compares the packaged lifecycle with its source. Review included the original 106 Classic JSON examples, desktop and phone layouts and the setup paths for both engines.

`npm run check`, `npm run docs:check`, `npm test`, `npm run test:all` and `npm run toolkit:test` passed for the release candidate. Both test runs passed 925 tests with the sibling catalog available. Both installed starters completed an assistant turn and the paid preview startup check without a paid move. tzdocs checked and built 13 pages from the package. The website passed 36 tests against the preceding registry release during integration. The final publication record belongs with the matching GitHub Release and website build.
