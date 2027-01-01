# Phase 1 · Local text session

The experimental named `engine` at `ai-adventure-kit/engine` loads a relative entry through `source.read`. It declares `requires: ["ai"]`. Construction validates the module, service and listing. Only start and play call the host’s language service. The service receives private instructions, JSON input and a cancellation signal. Do not forward that data to the player.

The existing and draft sessions share proposal validation, notebook edits, opening and move rules. The draft session retains the notebook, scene, outcome, exchange count and two recent exchanges. It retains opening context only for the first two moves. A checkpoint includes the edition, story ID, content hash and format version. Restore returns the last public reply so a question survives a cold attach. The host owns undo, redo and named saves. A new exchange can change the dialogue without spending game time. The draft omits `turnsSpent` and signals undo eligibility separately.

## Try the offline rehearsal

Use Node.js 24 or later. Run `npm ci` in this checkout. For the optional integration checks, install a reviewed local build of the draft reference package in this checkout without saving a dependency. From a sibling checkout, for example, use `npm install --no-save --package-lock=false --ignore-scripts --install-links ../universal-adventure-interface` after the reference owner builds it.

```sh
npm run test:uai
node tests/uai/ferry.mjs plain
node tests/uai/ferry.mjs ansi
```

Try `look in hamper`, `take spoon`, `signal the captain`, `:save pier`, `strike bell`, `save letter`, `board`, `:undo`, `:redo`, `:restore pier`. Answer the restored question by striking the bell again. Board without saving the letter to see the other ending. Use `:quit` to leave.

## Evidence and boundaries

- The [local model fixture](../../../templates/the-last-ferry/tests/language-fixture.mjs) supplies repeatable replies for this short route. Both plain and Windows ANSI reached victory, restored the question and restarted. Each input boundary also resumed through JSON in a new Node process. Both possible endings, isolated branches, aborts, invalid saves and model correction were checked.
- One isolated consumer installed local archives for the two kits and reference host. TypeScript accepted both engine exports. For each game the listing, direct file with explicit engine and suffix discovery produced identical frames. Both reached victory and passed undo, redo, named saves, direct restore and restart. No model requests on redraw or recovery.
- Full kit and catalog regression, installed toolkit, guide checks and independent review completed. Review found the unsupported turn cost and a missing reply on fresh terminal attachment. The terminal now accepts a checkpoint in `resume`.
- Offline scripted play only. No live model, cost, or human playtest recording. Game Master feedback on problems, entertainment and optional challenges was off.
- This proof uses a single text module and a language-only service. The tool-enabled transport, web player and existing CLI remain in place. No deployment or package release. Check illustrations, resource ownership and service limits before a wider cutover.
