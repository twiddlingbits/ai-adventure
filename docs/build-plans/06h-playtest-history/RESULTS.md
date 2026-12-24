# Private Thinking playtest history

The local toolkit writes one ignored JSONL file per successful opening when `--playtest` or `playtest: true` is enabled. An observer alone can still receive events without writing a file. Opening metadata identifies the loaded story, toolkit, model, Git commit and local changes where available. The story hash covers the module and illustrations. It does not include listing or test edits. Undo references the earlier event. Retried and failed requests add no line.

The reviewer identified draft-local Git executable lookup, inherited repository settings, a misleading ignore pattern and internal session data in callback arguments. The revised implementation isolates Git discovery, skips status with local filters, checks the ignore rule exactly and passes only the observation to callbacks. Independent review found no remaining blockers.

## Verification

- Type and authoring documentation checks passed. Installing and exercising the packed toolkit passed for both engines.
- The engine suite and the suite with the sibling catalog each passed 954 tests. A clean catalog submission against the local toolkit passed six validator tests and all 22 Classic cases. The catalog’s published dependency still expects the older Thinking opening format. Use the matching toolkit for these drafts until the release and pin update.
- An independent reviewer described two new object illustrations without seeing the source prompts or story. The authoring record and story-specific checks stay with the draft in the catalog.
- Three feedback games and two ordinary games with Terra produced 44 GM responses. All 178 image fetches checked against the draft matched. The three reports contained 29 observations and six Undo events. Ordinary games created no history.
- Weapon choice, exchange, purse, return to the floor, retreat, timing and both victory approaches were exercised. An initial ending still offered loose objects. After clarifying the ending, two ordinary victories, a feedback victory and a retreat ended with the final scene alone. No sword appeared in either object list after winning in these runs.
- The GM reported no issues, 22 entertainment ideas and 17 optional challenges, including repeats. The missed ending discrepancy illustrates why reviewers should check the images and object lists independently. No additional difficulty changes were made.

No release, deployment or public game change. The private history contains neither the replay transcript nor a copy of the draft. Keep reproducible scenarios in the adventure’s tests.
